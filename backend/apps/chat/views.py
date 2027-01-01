from django.db.models import Q
from drf_spectacular.utils import extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.consultations.models import Consultation
from apps.core.api import page_of, paginated, validated_query

from . import services
from .serializers import (
    ConversationQuerySerializer,
    ConversationSerializer,
    MessageListSerializer,
    MessageQuerySerializer,
)


class ConversationListView(APIView):
    @extend_schema(
        operation_id="list_conversations",
        parameters=[ConversationQuerySerializer],
        responses=page_of(ConversationSerializer),
    )
    def get(self, request):
        query = validated_query(ConversationQuerySerializer, request)
        conversations = services.conversations_of(request.user)
        if query["is_open"] is not None:
            is_open = Q(consultation__status=Consultation.Status.ACTIVE)
            conversations = conversations.filter(
                is_open if query["is_open"] else ~is_open
            )
        return paginated(conversations, query, ConversationSerializer)


class ConversationView(APIView):
    @extend_schema(operation_id="get_conversation", responses=ConversationSerializer)
    def get(self, request, conversation_id):
        conversation = services.get_conversation(request.user, conversation_id)
        return Response(ConversationSerializer(conversation).data)


class MessageListView(APIView):
    @extend_schema(
        operation_id="list_messages",
        parameters=[MessageQuerySerializer],
        responses=MessageListSerializer,
    )
    def get(self, request, conversation_id):
        query = validated_query(MessageQuerySerializer, request)
        conversation = services.get_conversation(request.user, conversation_id)
        messages = conversation.messages.prefetch_related("files")
        limit = query["limit"]
        # One more than asked for tells whether there are others.
        if "after" in query:
            found = list(messages.filter(sequence__gt=query["after"])[: limit + 1])
            results = found[:limit]
        else:
            if "before" in query:
                messages = messages.filter(sequence__lt=query["before"])
            found = list(messages.order_by("-sequence")[: limit + 1])
            results = found[:limit][::-1]
        page = {"results": results, "has_more": len(found) > limit}
        return Response(MessageListSerializer(page).data)
