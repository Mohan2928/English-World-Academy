# Generated for CourseMaterial model

import django.db.models.deletion
from django.db import migrations, models
import website.models


class Migration(migrations.Migration):

    dependencies = [
        ('website', '0005_phase2_security_audit_and_student_account'),
    ]

    operations = [
        migrations.CreateModel(
            name='CourseMaterial',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('title', models.CharField(max_length=200)),
                ('description', models.TextField(blank=True)),
                ('material_type', models.CharField(choices=[('document', 'PDF Document / Notes'), ('archive', 'ZIP Resource Bundle'), ('video', 'Recorded Lesson Video'), ('youtube', 'YouTube Video Link')], max_length=20)),
                ('file', models.FileField(blank=True, null=True, storage=website.models.protected_media_storage, upload_to='course_materials/%Y/%m/')),
                ('file_size', models.BigIntegerField(blank=True, null=True)),
                ('mime_type', models.CharField(blank=True, max_length=100)),
                ('youtube_url', models.URLField(blank=True, max_length=500, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('course', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='materials', to='website.course')),
            ],
            options={
                'ordering': ['-created_at'],
            },
        ),
    ]
