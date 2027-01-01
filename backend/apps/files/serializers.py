from rest_framework import serializers

from .models import File


class FileUploadSerializer(serializers.Serializer):
    file = serializers.FileField()
    purpose = serializers.ChoiceField(choices=File.Purpose.choices)


class FileSerializer(serializers.ModelSerializer):
    class Meta:
        model = File
        fields = ["id", "name", "content_type", "size_bytes", "created_at"]
        read_only_fields = fields
