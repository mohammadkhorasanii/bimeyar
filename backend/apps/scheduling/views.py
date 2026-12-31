from django.conf import settings
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.accounts.permissions import has_role
from apps.consultations import transitions
from apps.consultations.models import Consultation
from apps.consultations.views import own_consultation
from apps.core.api import page_of, paginated, validated, validated_query

from . import booking, calendar
from .models import Appointment, ScheduleSettings
from .serializers import (
    AdminAppointmentSerializer,
    AppointmentQuerySerializer,
    AppointmentSerializer,
    BlockedPeriodInputSerializer,
    BlockedPeriodSerializer,
    DateRangeSerializer,
    DateWindowInputSerializer,
    DateWindowSerializer,
    LocationSerializer,
    RescheduleSerializer,
    ScheduleSettingsSerializer,
    SelectSlotSerializer,
    SlotListSerializer,
    WeeklyWindowSerializer,
)
from .throttles import SelectSlotThrottle

MAX_WEEKLY_WINDOWS = 50


def slot_list(request, method, **options):
    query = validated_query(DateRangeSerializer, request)
    booking.expire_holds()
    slots = calendar.free_slots(method, query["from"], query["to"], **options)
    schedule = ScheduleSettings.objects.get(method=method)
    return Response(
        SlotListSerializer(
            {
                "time_zone": settings.TIME_ZONE,
                "duration_minutes": schedule.duration_minutes,
                "slots": slots,
            }
        ).data
    )


class SlotListView(APIView):
    @extend_schema(
        operation_id="list_slots",
        parameters=[DateRangeSerializer],
        responses=SlotListSerializer,
    )
    def get(self, request, consultation_id):
        consultation = own_consultation(request, consultation_id)
        if consultation.status != Consultation.Status.AWAITING_APPOINTMENT:
            raise transitions.invalid_status()
        return slot_list(request, consultation.method_id)


class AppointmentView(APIView):
    def get_throttles(self):
        return [SelectSlotThrottle()] if self.request.method == "POST" else []

    @extend_schema(
        operation_id="select_slot",
        request=SelectSlotSerializer,
        responses={201: AppointmentSerializer},
    )
    def post(self, request, consultation_id):
        consultation = own_consultation(request, consultation_id)
        data = validated(SelectSlotSerializer, request)
        appointment = booking.select_slot(consultation, **data)
        return Response(
            AppointmentSerializer(appointment).data, status=status.HTTP_201_CREATED
        )

    @extend_schema(operation_id="release_slot", responses={204: None})
    def delete(self, request, consultation_id):
        booking.release_slot(own_consultation(request, consultation_id))
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminAppointmentListView(APIView):
    permission_classes = [has_role(Role.CONSULTANT, Role.ADMIN)]

    @extend_schema(
        operation_id="admin_list_appointments",
        parameters=[AppointmentQuerySerializer],
        responses=page_of(AdminAppointmentSerializer),
    )
    def get(self, request):
        query = validated_query(AppointmentQuerySerializer, request)
        booking.expire_holds()
        appointments = Appointment.objects.select_related(
            "consultation__client"
        ).filter(starts_at__date__range=(query["from"], query["to"]))
        for name in ("method", "status"):
            if name in query:
                appointments = appointments.filter(**{name: query[name]})
        return paginated(appointments, query, AdminAppointmentSerializer)


class RescheduleSlotListView(APIView):
    permission_classes = [has_role(Role.CONSULTANT, Role.ADMIN)]

    @extend_schema(
        operation_id="list_reschedule_slots",
        parameters=[DateRangeSerializer],
        responses=SlotListSerializer,
    )
    def get(self, request, appointment_id):
        appointment = get_object_or_404(Appointment, id=appointment_id)
        return slot_list(request, appointment.method, moving=appointment)


class RescheduleView(APIView):
    permission_classes = [has_role(Role.CONSULTANT, Role.ADMIN)]

    @extend_schema(
        operation_id="reschedule_appointment",
        request=RescheduleSerializer,
        responses=AdminAppointmentSerializer,
    )
    def post(self, request, appointment_id):
        appointment = get_object_or_404(Appointment, id=appointment_id)
        data = validated(RescheduleSerializer, request)
        booking.expire_holds()
        appointment = booking.reschedule(appointment, actor=request.user, **data)
        return Response(AdminAppointmentSerializer(appointment).data)


class AppointmentLocationView(APIView):
    permission_classes = [has_role(Role.ADMIN)]

    @extend_schema(
        operation_id="set_appointment_location",
        request=LocationSerializer,
        responses=AdminAppointmentSerializer,
    )
    def put(self, request, appointment_id):
        appointment = get_object_or_404(Appointment, id=appointment_id)
        location = validated(LocationSerializer, request)
        appointment = booking.set_location(
            appointment, actor=request.user, location=location
        )
        return Response(AdminAppointmentSerializer(appointment).data)


class ScheduleView(APIView):
    """Part of a calendar: consultants read it and admins change it."""

    def get_permissions(self):
        roles = [Role.ADMIN]
        if self.request.method == "GET":
            roles.append(Role.CONSULTANT)
        return [has_role(*roles)()]

    def get_schedule(self):
        return get_object_or_404(
            ScheduleSettings, method=self.kwargs["scheduled_method"]
        )


class ScheduleSettingsView(ScheduleView):
    @extend_schema(
        operation_id="get_schedule_settings", responses=ScheduleSettingsSerializer
    )
    def get(self, request, scheduled_method):
        return Response(ScheduleSettingsSerializer(self.get_schedule()).data)

    @extend_schema(
        operation_id="update_schedule_settings",
        request=ScheduleSettingsSerializer,
        responses=ScheduleSettingsSerializer,
    )
    def put(self, request, scheduled_method):
        schedule = self.get_schedule()
        serializer = ScheduleSettingsSerializer(
            data=request.data, context={"method": scheduled_method}
        )
        serializer.is_valid(raise_exception=True)
        schedule = calendar.update_settings(
            schedule, actor=request.user, **serializer.validated_data
        )
        return Response(ScheduleSettingsSerializer(schedule).data)


class WeeklyWindowsView(ScheduleView):
    @extend_schema(
        operation_id="get_weekly_windows", responses=WeeklyWindowSerializer(many=True)
    )
    def get(self, request, scheduled_method):
        return self.respond(self.get_schedule())

    @extend_schema(
        operation_id="replace_weekly_windows",
        request=WeeklyWindowSerializer(many=True),
        responses=WeeklyWindowSerializer(many=True),
    )
    def put(self, request, scheduled_method):
        schedule = self.get_schedule()
        serializer = WeeklyWindowSerializer(
            data=request.data, many=True, max_length=MAX_WEEKLY_WINDOWS
        )
        serializer.is_valid(raise_exception=True)
        calendar.replace_weekly_windows(
            schedule, serializer.validated_data, actor=request.user
        )
        return self.respond(schedule)

    def respond(self, schedule):
        windows = schedule.weekly_windows.order_by("weekday", "start_time")
        return Response(WeeklyWindowSerializer(windows, many=True).data)


class DateWindowListView(ScheduleView):
    @extend_schema(
        operation_id="list_date_windows", responses=DateWindowSerializer(many=True)
    )
    def get(self, request, scheduled_method):
        windows = self.get_schedule().date_windows.filter(
            date__gte=timezone.localdate()
        )
        return Response(DateWindowSerializer(windows, many=True).data)

    @extend_schema(
        operation_id="create_date_window",
        request=DateWindowInputSerializer,
        responses={201: DateWindowSerializer},
    )
    def post(self, request, scheduled_method):
        schedule = self.get_schedule()
        data = validated(DateWindowInputSerializer, request)
        window = calendar.add_date_window(schedule, actor=request.user, **data)
        return Response(
            DateWindowSerializer(window).data, status=status.HTTP_201_CREATED
        )


class DateWindowView(ScheduleView):
    @extend_schema(operation_id="delete_date_window", responses={204: None})
    def delete(self, request, scheduled_method, window_id):
        window = get_object_or_404(self.get_schedule().date_windows, id=window_id)
        calendar.delete_date_window(window, actor=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class BlockedPeriodListView(ScheduleView):
    @extend_schema(
        operation_id="list_blocked_periods",
        responses=BlockedPeriodSerializer(many=True),
    )
    def get(self, request, scheduled_method):
        blocks = self.get_schedule().blocked_periods.filter(ends_at__gt=timezone.now())
        return Response(BlockedPeriodSerializer(blocks, many=True).data)

    @extend_schema(
        operation_id="create_blocked_period",
        request=BlockedPeriodInputSerializer,
        responses={201: BlockedPeriodSerializer},
    )
    def post(self, request, scheduled_method):
        schedule = self.get_schedule()
        data = validated(BlockedPeriodInputSerializer, request)
        booking.expire_holds()
        block = calendar.add_blocked_period(schedule, actor=request.user, **data)
        return Response(
            BlockedPeriodSerializer(block).data, status=status.HTTP_201_CREATED
        )


class BlockedPeriodView(ScheduleView):
    @extend_schema(operation_id="delete_blocked_period", responses={204: None})
    def delete(self, request, scheduled_method, block_id):
        block = get_object_or_404(self.get_schedule().blocked_periods, id=block_id)
        calendar.delete_blocked_period(block, actor=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)
