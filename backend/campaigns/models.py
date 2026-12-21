from django.db import models
from accounts.models import BrandProfile, CreatorProfile, User, Wallet


class Campaign(models.Model):
    """Brand sponsorship campaign with niche, budget, and lifecycle status."""

    class Status(models.TextChoices):
        OPEN = 'OPEN', 'Open'
        IN_PROGRESS = 'IN_PROGRESS', 'In Progress'
        COMPLETED = 'COMPLETED', 'Completed'
        DISPUTED = 'DISPUTED', 'Disputed'

    brand = models.ForeignKey(BrandProfile, on_delete=models.CASCADE, related_name='campaigns')
    title = models.CharField(max_length=255)
    description = models.TextField()
    niche = models.CharField(max_length=30, choices=CreatorProfile.Niche.choices)
    total_budget = models.DecimalField(max_digits=14, decimal_places=2)
    deadline = models.DateField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OPEN)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} ({self.brand.company_name})"


class WalletTransaction(models.Model):
    """Immutable financial audit ledger for all wallet & escrow movements."""

    class TxType(models.TextChoices):
        DEPOSIT = 'DEPOSIT', 'Deposit'
        ESCROW_LOCK = 'ESCROW_LOCK', 'Escrow Lock'
        MILESTONE_RELEASE = 'MILESTONE_RELEASE', 'Milestone Release'
        WITHDRAWAL = 'WITHDRAWAL', 'Withdrawal'
        REFUND = 'REFUND', 'Refund'

    wallet = models.ForeignKey(Wallet, on_delete=models.CASCADE, related_name='transactions')
    campaign = models.ForeignKey(
        Campaign,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='wallet_transactions',
    )
    tx_type = models.CharField(max_length=30, choices=TxType.choices)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    description = models.CharField(max_length=500)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-timestamp', '-id']

    def __str__(self):
        return f"{self.tx_type} {self.amount} ({self.wallet.user.email})"


class Collaboration(models.Model):
    """Contract between a Campaign and a Creator with locked 10% platform fee."""

    class Status(models.TextChoices):
        INVITED = 'INVITED', 'Invited'
        APPLIED = 'APPLIED', 'Creator Applied'
        ACTIVE = 'ACTIVE', 'Active'
        COMPLETED = 'COMPLETED', 'Completed'
        CANCELLED = 'CANCELLED', 'Cancelled'

    class InitiatedBy(models.TextChoices):
        BRAND = 'BRAND', 'Brand'
        CREATOR = 'CREATOR', 'Creator'

    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE, related_name='collaborations')
    creator = models.ForeignKey(CreatorProfile, on_delete=models.CASCADE, related_name='collaborations')
    agreed_amount = models.DecimalField(max_digits=14, decimal_places=2)
    platform_fee = models.DecimalField(max_digits=14, decimal_places=2)
    initiated_by = models.CharField(max_length=10, choices=InitiatedBy.choices, default=InitiatedBy.BRAND)
    pitch_message = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.INVITED)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.campaign.title} <-> {self.creator.display_name} ({self.status})"


class Milestone(models.Model):
    """30% Draft Script / 70% Final Video escrow release checkpoints."""

    class Stage(models.TextChoices):
        DRAFT_SCRIPT = 'DRAFT_SCRIPT', 'Draft Script'
        FINAL_VIDEO = 'FINAL_VIDEO', 'Final Video'

    class Status(models.TextChoices):
        PENDING = 'PENDING', 'Pending'
        SUBMITTED = 'SUBMITTED', 'Submitted'
        REVISION_REQUESTED = 'REVISION_REQUESTED', 'Revision Requested'
        APPROVED = 'APPROVED', 'Approved'

    collaboration = models.ForeignKey(Collaboration, on_delete=models.CASCADE, related_name='milestones')
    stage = models.CharField(max_length=20, choices=Stage.choices)
    percentage = models.IntegerField()
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    submission_url = models.URLField(blank=True)
    feedback_notes = models.TextField(blank=True)
    status = models.CharField(max_length=25, choices=Status.choices, default=Status.PENDING)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['percentage', 'id']

    def __str__(self):
        return f"{self.collaboration_id} | {self.stage} ({self.percentage}%) - {self.status}"


class Dispute(models.Model):
    """Dispute raised by Brand or Creator for Admin escrow arbitration."""

    class Status(models.TextChoices):
        OPEN = 'OPEN', 'Open'
        RESOLVED = 'RESOLVED', 'Resolved'

    collaboration = models.ForeignKey(Collaboration, on_delete=models.CASCADE, related_name='disputes')
    raised_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='disputes_raised')
    reason = models.TextField()
    admin_resolution = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OPEN)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Dispute #{self.id} on Collab #{self.collaboration_id} ({self.status})"
