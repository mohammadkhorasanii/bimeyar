from django.urls import path

from . import views

urlpatterns = [
    path("conversations/", views.ConversationListView.as_view()),
    path("conversations/<uuid:conversation_id>/", views.ConversationView.as_view()),
    path(
        "conversations/<uuid:conversation_id>/messages/",
        views.MessageListView.as_view(),
    ),
]
