from decimal import Decimal
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    """Custom manager using email as the unique identifier."""

    def create_user(self, email, full_name, password=None, role='CREATOR', **extra_fields):
        if not email:
            raise ValueError('Users must have an email address')
        email = self.normalize_email(email)
        user = self.model(email=email, full_name=full_name, role=role, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, full_name, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_verified', True)
        return self.create_user(email=email, full_name=full_name, password=password, role='ADMIN', **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    """Primary user model supporting Brand, Creator, and Admin roles."""

    class Role(models.TextChoices):
        BRAND = 'BRAND', 'Brand'
        CREATOR = 'CREATOR', 'Creator'
        ADMIN = 'ADMIN', 'Admin'

    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=255)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CREATOR)
    is_verified = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['full_name']

    class Meta:
        ordering = ['-date_joined']

    def __str__(self):
        return f"{self.email} ({self.role})"


class BrandProfile(models.Model):
    """Profile metadata for sponsor brands."""

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='brand_profile')
    company_name = models.CharField(max_length=255)
    industry = models.CharField(max_length=150, blank=True)
    website = models.URLField(blank=True)
    gst_number = models.CharField(max_length=30, blank=True)

    def __str__(self):
        return self.company_name


class CreatorProfile(models.Model):
    """Profile, audience metrics, and KYC status for content creators."""

    class Niche(models.TextChoices):
        TECH = 'TECH', 'Tech'
        FOOD = 'FOOD', 'Food'
        FITNESS = 'FITNESS', 'Fitness'
        FINANCE = 'FINANCE', 'Finance'
        LIFESTYLE = 'LIFESTYLE', 'Lifestyle'

    class Platform(models.TextChoices):
        YOUTUBE = 'YOUTUBE', 'YouTube'
        INSTAGRAM = 'INSTAGRAM', 'Instagram'

    class KYCStatus(models.TextChoices):
        PENDING = 'PENDING', 'Pending'
        VERIFIED = 'VERIFIED', 'Verified'
        REJECTED = 'REJECTED', 'Rejected'

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='creator_profile')
    display_name = models.CharField(max_length=255)
    niche = models.CharField(max_length=30, choices=Niche.choices, default=Niche.TECH)
    platform = models.CharField(max_length=30, choices=Platform.choices, default=Platform.YOUTUBE)
    channel_url = models.URLField(blank=True)
    followers_count = models.IntegerField(default=0)
    engagement_rate = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('0.00'))
    base_price = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    kyc_status = models.CharField(max_length=20, choices=KYCStatus.choices, default=KYCStatus.PENDING)

    def __str__(self):
        return f"{self.display_name} ({self.niche} / {self.platform})"


class Wallet(models.Model):
    """User escrow and available balance ledger."""

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='wallet')
    available_balance = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    escrow_locked_balance = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Wallet({self.user.email}: avail={self.available_balance}, escrow={self.escrow_locked_balance})"
