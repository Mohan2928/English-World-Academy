from django import forms
from .models import Contact, Review


class ContactForm(forms.ModelForm):

    class Meta:
        model = Contact
        fields = [
            "full_name",
            "email",
            "phone",
            "message",
        ]

        widgets = {
            "full_name": forms.TextInput(
                attrs={
                    "class": "form-control",
                    "placeholder": "Enter your full name",
                }
            ),
            "email": forms.EmailInput(
                attrs={
                    "class": "form-control",
                    "placeholder": "Enter your email address",
                }
            ),
            "phone": forms.TextInput(
                attrs={
                    "class": "form-control",
                    "placeholder": "Enter your phone number",
                }
            ),
            "message": forms.Textarea(
                attrs={
                    "class": "form-control",
                    "placeholder": "Write your message here...",
                    "rows": 5,
                }
            ),
        }

        labels = {
            "full_name": "Full Name",
            "email": "Email Address",
            "phone": "Phone Number",
            "message": "Message",
        }

class ReviewForm(forms.ModelForm):

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Reversed so the pure-CSS star widget (row-reverse + sibling
        # selectors) can highlight stars without any JavaScript.
        self.fields["rating"].choices = [(5, 5), (4, 4), (3, 3), (2, 2), (1, 1)]

    class Meta:
        model = Review
        fields = [
            "name",
            "rating",
            "message",
        ]

        widgets = {
            "name": forms.TextInput(
                attrs={
                    "class": "form-control",
                    "placeholder": "Enter your name",
                }
            ),
            "rating": forms.RadioSelect(),
            "message": forms.Textarea(
                attrs={
                    "class": "form-control",
                    "placeholder": "Share your experience with us...",
                    "rows": 4,
                }
            ),
        }

        labels = {
            "name": "Your Name",
            "rating": "Your Rating",
            "message": "Your Review",
        }