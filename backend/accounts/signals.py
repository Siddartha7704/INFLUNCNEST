from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import User, Wallet


@receiver(post_save, sender=User)
def create_user_wallet(sender, instance, created, **kwargs):
    """Ensure every newly created user automatically gets a Wallet."""
    if created:
        Wallet.objects.get_or_create(user=instance)
