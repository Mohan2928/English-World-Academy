from django.contrib import messages
from django.shortcuts import render, redirect
from django.urls import reverse

from .forms import ContactForm, ReviewForm
from .models import Gallery, Review


def home(request):

    if request.method == "POST" and "submit_review" in request.POST:

        review_form = ReviewForm(request.POST)

        if review_form.is_valid():
            review = review_form.save(commit=False)
            review.approved = True
            review.save()

            messages.success(
                request,
                "Thank you! Your review has been submitted and will appear once approved."
            )

            return redirect(reverse("home") + "#testimonials")

    else:

        review_form = ReviewForm()

    reviews = Review.objects.filter(approved=True)[:6]

    return render(
        request,
        "index.html",
        {
            "review_form": review_form,
            "reviews": reviews,
        }
    )


def about(request):
    return render(request, "about.html")


def courses(request):
    return render(request, "courses.html")


def gallery(request):
    images = Gallery.objects.all()
    return render(request, "gallery.html", {
        "images": images,
    })


def contact(request):

    if request.method == "POST":

        form = ContactForm(request.POST)

        if form.is_valid():
            form.save()

            messages.success(
                request,
                "Thank you! Your enquiry has been submitted successfully."
            )

            return redirect("contact")

    else:

        form = ContactForm()

    return render(
        request,
        "contact.html",
        {
            "form": form,
        }
    )