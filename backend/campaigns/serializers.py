from decimal import Decimal
from rest_framework import serializers
from accounts.models import CreatorProfile
from .models import Campaign, Collaboration, Dispute, Milestone, WalletTransaction


class WalletTransactionSerializer(serializers.ModelSerializer):
    campaign_title = serializers.CharField(source='campaign.title', read_only=True, default=None)
    user_email = serializers.EmailField(source='wallet.user.email', read_only=True)
    user_role = serializers.CharField(source='wallet.user.role', read_only=True)
    user_name = serializers.CharField(source='wallet.user.full_name', read_only=True)

    class Meta:
        model = WalletTransaction
        fields = [
            'id',
            'tx_type',
            'amount',
            'description',
            'campaign',
            'campaign_title',
            'user_email',
            'user_role',
            'user_name',
            'timestamp',
        ]


class CreatorDiscoverySerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source='user.email', read_only=True)
    full_name = serializers.CharField(source='user.full_name', read_only=True)
    match_score = serializers.SerializerMethodField()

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
            'match_score',
        ]

    def get_match_score(self, obj):
        if hasattr(obj, '_match_score'):
            return obj._match_score
        return compute_creator_match_score(obj, self.context.get('max_price'))


def compute_creator_match_score(creator, max_price=None):
    """Compute a deterministic 0-100 match score from engagement, KYC, and budget alignment."""
    # Engagement score: up to 40 points (8%+ engagement = full 40 pts)
    eng = float(creator.engagement_rate or 0)
    eng_score = min((eng / 8.0) * 40.0, 40.0)

    # KYC score: VERIFIED = 30, PENDING = 12, REJECTED = 0
    if creator.kyc_status == 'VERIFIED':
        kyc_score = 30.0
    elif creator.kyc_status == 'PENDING':
        kyc_score = 12.0
    else:
        kyc_score = 0.0

    # Budget alignment & reach score: up to 30 points
    price = float(creator.base_price or 0)
    if max_price is not None and max_price > 0:
        if price <= max_price:
            ratio = price / max_price
            # Optimal value within 40%-95% of budget scores highest
            budget_score = 30.0 if ratio >= 0.35 else 24.0
        else:
            over_ratio = (price - max_price) / max_price
            budget_score = max(0.0, 20.0 - over_ratio * 25.0)
    else:
        # Reward healthy reach/price efficiency when no budget filter is set
        followers = creator.followers_count or 0
        reach_bonus = min((followers / 500000.0) * 15.0, 15.0)
        value_bonus = 15.0 if price <= 80000 else max(6.0, 15.0 - ((price - 80000) / 100000.0) * 5.0)
        budget_score = reach_bonus + value_bonus

    total = round(min(max(eng_score + kyc_score + budget_score, 0.0), 100.0))
    return int(total)


class CampaignSerializer(serializers.ModelSerializer):
    brand_company = serializers.CharField(source='brand.company_name', read_only=True)
    brand_industry = serializers.CharField(source='brand.industry', read_only=True)
    collaborations_count = serializers.IntegerField(source='collaborations.count', read_only=True)
    applications_count = serializers.SerializerMethodField()
    my_collaboration_status = serializers.SerializerMethodField()

    class Meta:
        model = Campaign
        fields = [
            'id',
            'brand',
            'brand_company',
            'brand_industry',
            'title',
            'description',
            'niche',
            'total_budget',
            'deadline',
            'status',
            'collaborations_count',
            'applications_count',
            'my_collaboration_status',
            'created_at',
        ]
        read_only_fields = ['brand', 'status', 'created_at']

    def get_applications_count(self, obj):
        return obj.collaborations.filter(status=Collaboration.Status.APPLIED).count()

    def get_my_collaboration_status(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated or request.user.role != 'CREATOR':
            return None
        collab = (
            obj.collaborations.filter(creator=request.user.creator_profile)
            .exclude(status=Collaboration.Status.CANCELLED)
            .order_by('-created_at')
            .first()
        )
        return collab.status if collab else None


class MilestoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = Milestone
        fields = [
            'id',
            'collaboration',
            'stage',
            'percentage',
            'amount',
            'submission_url',
            'feedback_notes',
            'status',
            'updated_at',
        ]
        read_only_fields = ['collaboration', 'stage', 'percentage', 'amount', 'status', 'updated_at']


class DisputeSerializer(serializers.ModelSerializer):
    raised_by_email = serializers.EmailField(source='raised_by.email', read_only=True)
    raised_by_name = serializers.CharField(source='raised_by.full_name', read_only=True)
    raised_by_role = serializers.CharField(source='raised_by.role', read_only=True)
    campaign_title = serializers.CharField(source='collaboration.campaign.title', read_only=True)
    brand_company = serializers.CharField(source='collaboration.campaign.brand.company_name', read_only=True)
    creator_name = serializers.CharField(source='collaboration.creator.display_name', read_only=True)
    agreed_amount = serializers.DecimalField(
        source='collaboration.agreed_amount', max_digits=14, decimal_places=2, read_only=True
    )

    class Meta:
        model = Dispute
        fields = [
            'id',
            'collaboration',
            'raised_by',
            'raised_by_email',
            'raised_by_name',
            'raised_by_role',
            'campaign_title',
            'brand_company',
            'creator_name',
            'agreed_amount',
            'reason',
            'admin_resolution',
            'status',
            'created_at',
        ]
        read_only_fields = ['collaboration', 'raised_by', 'admin_resolution', 'status', 'created_at']


class CollaborationSerializer(serializers.ModelSerializer):
    campaign_title = serializers.CharField(source='campaign.title', read_only=True)
    campaign_niche = serializers.CharField(source='campaign.niche', read_only=True)
    campaign_deadline = serializers.DateField(source='campaign.deadline', read_only=True)
    campaign_status = serializers.CharField(source='campaign.status', read_only=True)
    brand_company = serializers.CharField(source='campaign.brand.company_name', read_only=True)
    brand_email = serializers.EmailField(source='campaign.brand.user.email', read_only=True)
    creator_name = serializers.CharField(source='creator.display_name', read_only=True)
    creator_platform = serializers.CharField(source='creator.platform', read_only=True)
    creator_niche = serializers.CharField(source='creator.niche', read_only=True)
    creator_kyc = serializers.CharField(source='creator.kyc_status', read_only=True)
    creator_email = serializers.EmailField(source='creator.user.email', read_only=True)
    creator_followers = serializers.IntegerField(source='creator.followers_count', read_only=True)
    creator_engagement = serializers.DecimalField(
        source='creator.engagement_rate', max_digits=5, decimal_places=2, read_only=True
    )
    net_creator_payout = serializers.SerializerMethodField()
    milestones = MilestoneSerializer(many=True, read_only=True)
    disputes = DisputeSerializer(many=True, read_only=True)

    class Meta:
        model = Collaboration
        fields = [
            'id',
            'campaign',
            'campaign_title',
            'campaign_niche',
            'campaign_deadline',
            'campaign_status',
            'brand_company',
            'brand_email',
            'creator',
            'creator_name',
            'creator_platform',
            'creator_niche',
            'creator_kyc',
            'creator_email',
            'creator_followers',
            'creator_engagement',
            'agreed_amount',
            'platform_fee',
            'net_creator_payout',
            'initiated_by',
            'pitch_message',
            'status',
            'created_at',
            'milestones',
            'disputes',
        ]

    def get_net_creator_payout(self, obj):
        return str((Decimal(obj.agreed_amount) - Decimal(obj.platform_fee)).quantize(Decimal('0.01')))
