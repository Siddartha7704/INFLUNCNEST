from decimal import Decimal
from django.contrib.auth import authenticate
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken
from .models import BrandProfile, CreatorProfile, User, Wallet


class WalletSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Wallet
        fields = ['available_balance', 'escrow_locked_balance', 'updated_at']


class BrandProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = BrandProfile
        fields = ['id', 'company_name', 'industry', 'website', 'gst_number']


class CreatorProfileSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source='user.email', read_only=True)
    full_name = serializers.CharField(source='user.full_name', read_only=True)

    class Meta:
        model = CreatorProfile
        fields = [
            'id',
            'email',
            'full_name',
            'display_name',
            'niche',
            'platform',
            'channel_url',
            'followers_count',
            'engagement_rate',
            'base_price',
            'kyc_status',
        ]
        read_only_fields = ['kyc_status']


class UserSerializer(serializers.ModelSerializer):
    brand_profile = BrandProfileSerializer(read_only=True)
    creator_profile = CreatorProfileSerializer(read_only=True)
    wallet = WalletSummarySerializer(read_only=True)

    class Meta:
        model = User
        fields = [
            'id',
            'email',
            'full_name',
            'role',
            'is_verified',
            'date_joined',
            'brand_profile',
            'creator_profile',
            'wallet',
        ]


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    full_name = serializers.CharField(max_length=255)
    password = serializers.CharField(write_only=True, min_length=6)
    role = serializers.ChoiceField(choices=['BRAND', 'CREATOR'])

    # Brand fields
    company_name = serializers.CharField(max_length=255, required=False, allow_blank=True)
    industry = serializers.CharField(max_length=150, required=False, allow_blank=True)
    website = serializers.URLField(required=False, allow_blank=True)
    gst_number = serializers.CharField(max_length=30, required=False, allow_blank=True)

    # Creator fields
    display_name = serializers.CharField(max_length=255, required=False, allow_blank=True)
    niche = serializers.ChoiceField(choices=CreatorProfile.Niche.choices, required=False, default='TECH')
    platform = serializers.ChoiceField(choices=CreatorProfile.Platform.choices, required=False, default='YOUTUBE')
    channel_url = serializers.URLField(required=False, allow_blank=True)
    followers_count = serializers.IntegerField(required=False, min_value=0, default=10000)
    engagement_rate = serializers.DecimalField(max_digits=5, decimal_places=2, required=False, default=Decimal('4.50'))
    base_price = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, default=Decimal('25000.00'))

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return value.lower()

    def validate(self, attrs):
        role = attrs.get('role')
        if role == 'BRAND' and not attrs.get('company_name'):
            raise serializers.ValidationError({'company_name': 'Company name is required for Brand registration.'})
        if role == 'CREATOR' and not attrs.get('display_name'):
            attrs['display_name'] = attrs.get('full_name')
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        role = validated_data['role']
        user = User.objects.create_user(
            email=validated_data['email'],
            full_name=validated_data['full_name'],
            password=validated_data['password'],
            role=role,
            is_verified=(role == 'BRAND'),
        )
        if role == 'BRAND':
            BrandProfile.objects.create(
                user=user,
                company_name=validated_data.get('company_name', validated_data['full_name']),
                industry=validated_data.get('industry', ''),
                website=validated_data.get('website', ''),
                gst_number=validated_data.get('gst_number', ''),
            )
        else:
            CreatorProfile.objects.create(
                user=user,
                display_name=validated_data.get('display_name', validated_data['full_name']),
                niche=validated_data.get('niche', 'TECH'),
                platform=validated_data.get('platform', 'YOUTUBE'),
                channel_url=validated_data.get('channel_url', ''),
                followers_count=validated_data.get('followers_count', 10000),
                engagement_rate=validated_data.get('engagement_rate', Decimal('4.50')),
                base_price=validated_data.get('base_price', Decimal('25000.00')),
                kyc_status=CreatorProfile.KYCStatus.PENDING,
            )
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        email = attrs.get('email', '').lower()
        password = attrs.get('password', '')
        user = authenticate(username=email, password=password)
        if not user:
            raise serializers.ValidationError('Invalid email or password.')
        if not user.is_active:
            raise serializers.ValidationError('This account has been deactivated.')
        refresh = RefreshToken.for_user(user)
        return {
            'user': user,
            'access': str(refresh.access_token),
            'refresh': str(refresh),
        }
