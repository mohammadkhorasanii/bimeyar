from datetime import timedelta
from itertools import pairwise

from django.utils import timezone
from rest_framework import serializers

from apps.core.api import PageQuerySerializer

from .models import Appointment, BlockedPeriod, ScheduledMethod, WeeklyWindow

MAX_RANGE_DAYS = 31


class LocationSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=150)
    address = serializers.CharField(max_length=500)


class AppointmentSerializer(serializers.ModelSerializer):
    location = LocationSerializer(read_only=True, allow_null=True)

    class Meta:
        model = Appointment
        fields = [
            "id",
            "consultation_id",
            "method",
            "status",
            "starts_at",
            "ends_at",
            "hold_expires_at",
            "location",
        ]
        read_only_fields = fields


class AdminAppointmentSerializer(AppointmentSerializer):
    client_name = serializers.CharField(
        source="consultation.client.full_name", read_only=True
    )
    client_mobile = serializers.CharField(
        source="consultation.client.mobile", read_only=True
    )
    subject = serializers.CharField(source="consultation.subject", read_only=True)

    class Meta(AppointmentSerializer.Meta):
        fields = [
            *AppointmentSerializer.Meta.fields,
            "client_name",
            "client_mobile",
            "subject",
        ]
        read_only_fields = fields


class DateRangeSerializer(serializers.Serializer):
    def get_fields(self):
        # `from` cannot be the name of a class attribute.
        return {
            "from": serializers.DateField(),
            "to": serializers.DateField(),
            **super().get_fields(),
        }

    def validate(self, attrs):
        if attrs["to"] < attrs["from"]:
            message = "پایان بازه پیش از شروع آن است."
            raise serializers.ValidationError({"to": message})
        if attrs["to"] - attrs["from"] > timedelta(days=MAX_RANGE_DAYS):
            message = "بازه بیشتر از ۳۱ روز است."
            raise serializers.ValidationError({"to": message})
        return attrs


class AppointmentQuerySerializer(DateRangeSerializer, PageQuerySerializer):
    method = serializers.ChoiceField(choices=ScheduledMethod.choices, required=False)
    status = serializers.ChoiceField(choices=Appointment.Status.choices, required=False)


class SlotSerializer(serializers.Serializer):
    starts_at = serializers.DateTimeField()
    ends_at = serializers.DateTimeField()


class SlotListSerializer(serializers.Serializer):
    time_zone = serializers.CharField()
    duration_minutes = serializers.IntegerField()
    slots = SlotSerializer(many=True)


class SelectSlotSerializer(serializers.Serializer):
    starts_at = serializers.DateTimeField()


class RescheduleSerializer(SelectSlotSerializer):
    reason = serializers.CharField(max_length=1000)


class ScheduleSettingsSerializer(serializers.Serializer):
    method = serializers.CharField(read_only=True)
    duration_minutes = serializers.IntegerField(min_value=5, max_value=480)
    gap_minutes = serializers.IntegerField(min_value=0, max_value=240)
    min_notice_minutes = serializers.IntegerField(min_value=0, max_value=43200)
    max_advance_days = serializers.IntegerField(min_value=1, max_value=365)
    hold_minutes = serializers.IntegerField(min_value=5, max_value=1440)
    cancellation_notice_minutes = serializers.IntegerField(
        min_value=0, max_value=43200
    )
    default_location = LocationSerializer(allow_null=True)

    def validate_default_location(self, location):
        if location and self.context["method"] != ScheduledMethod.IN_PERSON:
            raise serializers.ValidationError("فقط نوبت حضوری مکان دارد.")
        return location


class WindowSerializer(serializers.Serializer):
    start_time = serializers.TimeField(format="%H:%M", input_formats=["%H:%M"])
    end_time = serializers.TimeField(format="%H:%M", input_formats=["%H:%M"])

    def validate(self, attrs):
        if attrs["end_time"] <= attrs["start_time"]:
            message = "ساعت پایان باید پس از ساعت شروع باشد."
            raise serializers.ValidationError({"end_time": message})
        return attrs


class WeeklyWindowListSerializer(serializers.ListSerializer):
    def validate(self, windows):
        windows = sorted(windows, key=lambda w: (w["weekday"], w["start_time"]))
        for one, other in pairwise(windows):
            if (
                one["weekday"] == other["weekday"]
                and other["start_time"] < one["end_time"]
            ):
                raise serializers.ValidationError("بازه‌های یک روز تداخل دارند.")
        return windows


class WeeklyWindowSerializer(WindowSerializer):
    weekday = serializers.ChoiceField(choices=WeeklyWindow.WEEKDAYS)

    class Meta:
        list_serializer_class = WeeklyWindowListSerializer


class DateWindowInputSerializer(WindowSerializer):
    date = serializers.DateField()

    def validate_date(self, date):
        if date < timezone.localdate():
            raise serializers.ValidationError("این تاریخ گذشته است.")
        return date


class DateWindowSerializer(DateWindowInputSerializer):
    id = serializers.IntegerField(read_only=True)


class BlockedPeriodInputSerializer(serializers.ModelSerializer):
    class Meta:
        model = BlockedPeriod
        fields = ["starts_at", "ends_at", "note"]

    def validate(self, attrs):
        if attrs["ends_at"] <= attrs["starts_at"]:
            message = "پایان بازه باید پس از شروع آن باشد."
            raise serializers.ValidationError({"ends_at": message})
        if attrs["ends_at"] <= timezone.now():
            raise serializers.ValidationError({"ends_at": "این بازه گذشته است."})
        return attrs


class BlockedPeriodSerializer(BlockedPeriodInputSerializer):
    class Meta(BlockedPeriodInputSerializer.Meta):
        fields = ["id", *BlockedPeriodInputSerializer.Meta.fields]
