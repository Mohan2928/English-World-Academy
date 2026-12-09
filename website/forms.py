from django import forms
from django.contrib.auth import get_user_model, password_validation
from django.core.exceptions import ValidationError
from django.db.models import Q
from django.core.validators import RegexValidator

from .models import Contact, Review, StudentProfile


User = get_user_model()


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


class StudentRegistrationForm(forms.Form):
    full_name = forms.CharField(
        max_length=150,
        widget=forms.TextInput(attrs={"class": "form-control", "autocomplete": "name"}),
    )
    email = forms.EmailField(
        max_length=150,
        widget=forms.EmailInput(attrs={"class": "form-control", "autocomplete": "email"}),
    )
    phone = forms.CharField(
        max_length=15,
        validators=[
            RegexValidator(
                regex=r"^\+?[0-9\s()-]{7,15}$",
                message="Enter a valid phone number.",
            ),
        ],
        widget=forms.TextInput(attrs={"class": "form-control", "autocomplete": "tel"}),
    )
    password = forms.CharField(
        strip=False,
        widget=forms.PasswordInput(
            attrs={"class": "form-control", "autocomplete": "new-password"}
        ),
    )
    confirm_password = forms.CharField(
        strip=False,
        label="Confirm password",
        widget=forms.PasswordInput(
            attrs={"class": "form-control", "autocomplete": "new-password"}
        ),
    )

    def clean_email(self):
        email = self.cleaned_data["email"].strip().lower()
        if User.objects.filter(Q(username__iexact=email) | Q(email__iexact=email)).exists():
            raise ValidationError("An account with this email address already exists.")
        if StudentProfile.objects.filter(email__iexact=email).exists():
            raise ValidationError("An account with this email address already exists.")
        return email

    def clean(self):
        cleaned_data = super().clean()
        password = cleaned_data.get("password")
        confirm_password = cleaned_data.get("confirm_password")

        if password and confirm_password and password != confirm_password:
            self.add_error("confirm_password", "The passwords do not match.")

        if password:
            user = User(
                username=cleaned_data.get("email", ""),
                email=cleaned_data.get("email", ""),
                first_name=cleaned_data.get("full_name", ""),
            )
            try:
                password_validation.validate_password(password, user=user)
            except ValidationError as error:
                self.add_error("password", error)

        return cleaned_data

    def save(self):
        if not self.is_valid():
            raise ValueError("StudentRegistrationForm must be valid before saving.")

        user = User.objects.create_user(
            username=self.cleaned_data["email"],
            email=self.cleaned_data["email"],
            first_name=self.cleaned_data["full_name"],
            password=self.cleaned_data["password"],
        )
        return StudentProfile.objects.create(
            user=user,
            full_name=self.cleaned_data["full_name"],
            email=self.cleaned_data["email"],
            phone=self.cleaned_data["phone"],
        )


class StudentLoginForm(forms.Form):
    email = forms.EmailField(
        label="Email address",
        max_length=150,
        widget=forms.EmailInput(
            attrs={"class": "form-control", "autocomplete": "email"}
        ),
    )
    password = forms.CharField(
        strip=False,
        widget=forms.PasswordInput(
            attrs={"class": "form-control", "autocomplete": "current-password"}
        ),
    )


class StudentProfileForm(forms.ModelForm):
    class Meta:
        model = StudentProfile
        fields = ["full_name", "phone"]
        widgets = {
            "full_name": forms.TextInput(
                attrs={"class": "form-control", "autocomplete": "name"}
            ),
            "phone": forms.TextInput(
                attrs={"class": "form-control", "autocomplete": "tel"}
            ),
        }