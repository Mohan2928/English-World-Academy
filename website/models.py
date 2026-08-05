from django.db import models


class Contact(models.Model):
    full_name = models.CharField(max_length=100)
    email = models.EmailField()
    phone = models.CharField(max_length=15)
    message = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Contact Enquiry"
        verbose_name_plural = "Contact Enquiries"
        ordering = ["-created_at"]

    def __str__(self):
        return self.full_name


class Review(models.Model):
    RATING_CHOICES = [(i, i) for i in range(1, 6)]

    name = models.CharField(max_length=100)
    rating = models.PositiveSmallIntegerField(choices=RATING_CHOICES, default=5)
    message = models.TextField()
    approved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Student Review"
        verbose_name_plural = "Student Reviews"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} ({self.rating}\u2605)"

    def star_range(self):
        return range(self.rating)

    def empty_star_range(self):
        return range(5 - self.rating)


class Gallery(models.Model):
    title = models.CharField(max_length=100)
    image = models.ImageField(upload_to="gallery/")
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Gallery Image"
        verbose_name_plural = "Gallery Images"
        ordering = ["-uploaded_at"]

    def __str__(self):
        return self.title