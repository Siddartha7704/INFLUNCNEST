from decimal import Decimal, InvalidOperation
from django.db import transaction
from django.db.models import Q, Sum
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import CreatorProfile, Wallet
from accounts.permissions import IsAdminRole, IsBrand, IsCreator
from .invoice import generate_collaboration_invoice_pdf
from .models import Campaign, Collaboration, Dispute, Milestone, WalletTransaction
from .serializers import (
    CampaignSerializer,
    CollaborationSerializer,
    CreatorDiscoverySerializer,
    DisputeSerializer,
    MilestoneSerializer,
    WalletTransactionSerializer,
    compute_creator_match_score,
)


def _parse_positive_decimal(raw_value, field_name='amount'):
    try:
        value = Decimal(str(raw_value))
    except (InvalidOperation, TypeError, ValueError):
        return None, f"Invalid {field_name}."
    if value <= Decimal('0.00'):
        return None, f"{field_name.capitalize()} must be greater than zero."
    return value.quantize(Decimal('0.01')), None


def _sync_campaign_completion(campaign):
    """Mark campaign COMPLETED if at least one collaboration completed and none remain active/invited."""
    if campaign.status == Campaign.Status.DISPUTED:
        return
    collabs = campaign.collaborations.all()
    if collabs.filter(status__in=[Collaboration.Status.INVITED, Collaboration.Status.ACTIVE]).exists():
        return
    if collabs.filter(status=Collaboration.Status.COMPLETED).exists():
        campaign.status = Campaign.Status.COMPLETED
        campaign.save(update_fields=['status'])


class WalletView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        wallet, _ = Wallet.objects.get_or_create(user=request.user)
        transactions = WalletTransaction.objects.filter(wallet=wallet).select_related('campaign', 'wallet__user')
        return Response({
            'available_balance': str(wallet.available_balance),
            'escrow_locked_balance': str(wallet.escrow_locked_balance),
            'updated_at': wallet.updated_at,
            'transactions': WalletTransactionSerializer(transactions, many=True).data,
        })


class WalletDepositView(APIView):
    permission_classes = [IsBrand]

    @transaction.atomic
    def post(self, request):
        amount, err = _parse_positive_decimal(request.data.get('amount'))
        if err:
            return Response({'detail': err}, status=status.HTTP_400_BAD_REQUEST)

        wallet = Wallet.objects.select_for_update().get(user=request.user)
        wallet.available_balance += amount
        wallet.save(update_fields=['available_balance', 'updated_at'])

        description = request.data.get('description') or f"Brand escrow wallet deposit of INR {amount:,.2f}"
        tx = WalletTransaction.objects.create(
            wallet=wallet,
            tx_type=WalletTransaction.TxType.DEPOSIT,
            amount=amount,
            description=description,
        )
        return Response({
            'available_balance': str(wallet.available_balance),
            'escrow_locked_balance': str(wallet.escrow_locked_balance),
            'transaction': WalletTransactionSerializer(tx).data,
        }, status=status.HTTP_200_OK)


class WalletWithdrawView(APIView):
    permission_classes = [IsCreator]

    @transaction.atomic
    def post(self, request):
        amount, err = _parse_positive_decimal(request.data.get('amount'))
        if err:
            return Response({'detail': err}, status=status.HTTP_400_BAD_REQUEST)

        wallet = Wallet.objects.select_for_update().get(user=request.user)
        if wallet.available_balance < amount:
            return Response(
                {'detail': 'Insufficient available balance for withdrawal.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        wallet.available_balance -= amount
        wallet.save(update_fields=['available_balance', 'updated_at'])

        description = request.data.get('description') or f"Creator bank payout withdrawal of INR {amount:,.2f}"
        tx = WalletTransaction.objects.create(
            wallet=wallet,
            tx_type=WalletTransaction.TxType.WITHDRAWAL,
            amount=amount,
            description=description,
        )
        return Response({
            'available_balance': str(wallet.available_balance),
            'escrow_locked_balance': str(wallet.escrow_locked_balance),
            'transaction': WalletTransactionSerializer(tx).data,
        }, status=status.HTTP_200_OK)


class CreatorDiscoveryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = CreatorProfile.objects.select_related('user').all()
        niche = request.query_params.get('niche')
        platform = request.query_params.get('platform')
        max_price_raw = request.query_params.get('max_price')
        search = request.query_params.get('search')

        if niche and niche != 'ALL':
            qs = qs.filter(niche=niche.upper())
        if platform and platform != 'ALL':
            qs = qs.filter(platform=platform.upper())

        max_price = None
        if max_price_raw:
            try:
                max_price = float(max_price_raw)
                qs = qs.filter(base_price__lte=Decimal(str(max_price)))
            except (ValueError, InvalidOperation):
                pass

        if search:
            qs = qs.filter(
                Q(display_name__icontains=search)
                | Q(user__full_name__icontains=search)
                | Q(niche__icontains=search)
                | Q(platform__icontains=search)
            )

        creators = list(qs)
        for c in creators:
            c._match_score = compute_creator_match_score(c, max_price=max_price)
        creators.sort(key=lambda c: c._match_score, reverse=True)

        serializer = CreatorDiscoverySerializer(creators, many=True, context={'max_price': max_price})
        return Response(serializer.data)


class CampaignListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role == 'BRAND':
            qs = Campaign.objects.filter(brand=user.brand_profile).select_related('brand').prefetch_related('collaborations')
        elif user.role == 'CREATOR':
            qs = Campaign.objects.filter(
                status__in=[Campaign.Status.OPEN, Campaign.Status.IN_PROGRESS]
            ).select_related('brand').prefetch_related('collaborations')
        else:
            qs = Campaign.objects.all().select_related('brand').prefetch_related('collaborations')

        niche = request.query_params.get('niche')
        if niche and niche != 'ALL':
            qs = qs.filter(niche=niche.upper())

        return Response(CampaignSerializer(qs, many=True, context={'request': request}).data)

    def post(self, request):
        if request.user.role != 'BRAND':
            return Response({'detail': 'Only brands can create campaigns.'}, status=status.HTTP_403_FORBIDDEN)

        serializer = CampaignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        campaign = serializer.save(brand=request.user.brand_profile, status=Campaign.Status.OPEN)
        return Response(CampaignSerializer(campaign, context={'request': request}).data, status=status.HTTP_201_CREATED)


class CampaignInviteView(APIView):
    permission_classes = [IsBrand]

    @transaction.atomic
    def post(self, request, pk):
        campaign = get_object_or_404(Campaign, pk=pk, brand=request.user.brand_profile)
        creator_id = request.data.get('creator_id')
        if not creator_id:
            return Response({'detail': 'creator_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        creator = get_object_or_404(CreatorProfile, pk=creator_id)
        agreed_amount, err = _parse_positive_decimal(request.data.get('agreed_amount'), 'agreed_amount')
        if err:
            return Response({'detail': err}, status=status.HTTP_400_BAD_REQUEST)

        existing = Collaboration.objects.filter(
            campaign=campaign,
            creator=creator,
            status__in=[Collaboration.Status.INVITED, Collaboration.Status.APPLIED, Collaboration.Status.ACTIVE],
        ).exists()
        if existing:
            return Response(
                {'detail': 'An active, invited, or applied proposal already exists for this creator on this campaign.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        platform_fee = (agreed_amount * Decimal('0.10')).quantize(Decimal('0.01'))
        collab = Collaboration.objects.create(
            campaign=campaign,
            creator=creator,
            agreed_amount=agreed_amount,
            platform_fee=platform_fee,
            initiated_by=Collaboration.InitiatedBy.BRAND,
            status=Collaboration.Status.INVITED,
        )
        return Response(CollaborationSerializer(collab).data, status=status.HTTP_201_CREATED)


class CampaignApplyView(APIView):
    """Allow Creators to send promotion requests/proposals to Brands for open campaigns."""

    permission_classes = [IsCreator]

    @transaction.atomic
    def post(self, request, pk):
        campaign = get_object_or_404(Campaign, pk=pk)
        if campaign.status not in (Campaign.Status.OPEN, Campaign.Status.IN_PROGRESS):
            return Response(
                {'detail': 'This campaign is not accepting promotion requests.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        creator = request.user.creator_profile
        existing = Collaboration.objects.filter(
            campaign=campaign,
            creator=creator,
            status__in=[Collaboration.Status.INVITED, Collaboration.Status.APPLIED, Collaboration.Status.ACTIVE],
        ).exists()
        if existing:
            return Response(
                {'detail': 'You already have a pending or active collaboration on this campaign.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        raw_amount = request.data.get('proposed_amount') or request.data.get('agreed_amount') or creator.base_price
        agreed_amount, err = _parse_positive_decimal(raw_amount, 'proposed_amount')
        if err:
            return Response({'detail': err}, status=status.HTTP_400_BAD_REQUEST)

        pitch_message = (request.data.get('pitch_message') or '').strip()
        platform_fee = (agreed_amount * Decimal('0.10')).quantize(Decimal('0.01'))
        collab = Collaboration.objects.create(
            campaign=campaign,
            creator=creator,
            agreed_amount=agreed_amount,
            platform_fee=platform_fee,
            initiated_by=Collaboration.InitiatedBy.CREATOR,
            pitch_message=pitch_message,
            status=Collaboration.Status.APPLIED,
        )
        return Response(CollaborationSerializer(collab).data, status=status.HTTP_201_CREATED)


class CollaborationListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        qs = Collaboration.objects.select_related(
            'campaign', 'campaign__brand', 'campaign__brand__user', 'creator', 'creator__user'
        ).prefetch_related('milestones', 'disputes', 'disputes__raised_by')

        if user.role == 'BRAND':
            qs = qs.filter(campaign__brand=user.brand_profile)
        elif user.role == 'CREATOR':
            qs = qs.filter(creator=user.creator_profile)

        return Response(CollaborationSerializer(qs, many=True).data)


class CollaborationRespondView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        collab = get_object_or_404(
            Collaboration.objects.select_for_update().select_related('campaign', 'campaign__brand', 'creator'),
            pk=pk,
        )
        user = request.user

        if collab.status == Collaboration.Status.INVITED:
            if user.role != 'CREATOR' or collab.creator_id != user.creator_profile.id:
                return Response(
                    {'detail': 'Only the invited creator can respond to this invitation.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
        elif collab.status == Collaboration.Status.APPLIED:
            if user.role != 'BRAND' or collab.campaign.brand_id != user.brand_profile.id:
                return Response(
                    {'detail': 'Only the campaign owner brand can respond to this creator proposal.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
        else:
            return Response(
                {'detail': f'Cannot respond to a collaboration in {collab.status} state.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        action = (request.data.get('action') or '').lower()
        if action not in ('accept', 'reject'):
            return Response({'detail': 'Action must be "accept" or "reject".'}, status=status.HTTP_400_BAD_REQUEST)

        if action == 'reject':
            collab.status = Collaboration.Status.CANCELLED
            collab.save(update_fields=['status'])
            return Response(CollaborationSerializer(collab).data, status=status.HTTP_200_OK)

        # Accept: lock 100% of agreed_amount in Brand escrow wallet and create 30%/70% milestones
        brand_user = collab.campaign.brand.user
        brand_wallet = Wallet.objects.select_for_update().get(user=brand_user)
        if brand_wallet.available_balance < collab.agreed_amount:
            return Response(
                {
                    'detail': (
                        f"Brand wallet has insufficient available balance (INR {brand_wallet.available_balance:,.2f}) "
                        f"to lock INR {collab.agreed_amount:,.2f} in escrow."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        brand_wallet.available_balance -= collab.agreed_amount
        brand_wallet.escrow_locked_balance += collab.agreed_amount
        brand_wallet.save(update_fields=['available_balance', 'escrow_locked_balance', 'updated_at'])

        WalletTransaction.objects.create(
            wallet=brand_wallet,
            campaign=collab.campaign,
            tx_type=WalletTransaction.TxType.ESCROW_LOCK,
            amount=collab.agreed_amount,
            description=(
                f"100% Escrow locked for {collab.creator.display_name} on '{collab.campaign.title}'"
            ),
        )

        collab.status = Collaboration.Status.ACTIVE
        collab.save(update_fields=['status'])

        if collab.campaign.status == Campaign.Status.OPEN:
            collab.campaign.status = Campaign.Status.IN_PROGRESS
            collab.campaign.save(update_fields=['status'])

        draft_amount = (collab.agreed_amount * Decimal('0.30')).quantize(Decimal('0.01'))
        final_amount = collab.agreed_amount - draft_amount

        Milestone.objects.create(
            collaboration=collab,
            stage=Milestone.Stage.DRAFT_SCRIPT,
            percentage=30,
            amount=draft_amount,
            status=Milestone.Status.PENDING,
        )
        Milestone.objects.create(
            collaboration=collab,
            stage=Milestone.Stage.FINAL_VIDEO,
            percentage=70,
            amount=final_amount,
            status=Milestone.Status.PENDING,
        )

        return Response(CollaborationSerializer(collab).data, status=status.HTTP_200_OK)


class MilestoneSubmitView(APIView):
    permission_classes = [IsCreator]

    @transaction.atomic
    def post(self, request, pk):
        milestone = get_object_or_404(
            Milestone.objects.select_for_update().select_related('collaboration', 'collaboration__creator'),
            pk=pk,
            collaboration__creator=request.user.creator_profile,
        )
        collab = milestone.collaboration

        if collab.status != Collaboration.Status.ACTIVE:
            return Response(
                {'detail': 'Milestones can only be submitted for ACTIVE collaborations.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if collab.disputes.filter(status=Dispute.Status.OPEN).exists():
            return Response(
                {'detail': 'Cannot submit milestones while an open dispute exists.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if milestone.status == Milestone.Status.APPROVED:
            return Response({'detail': 'This milestone is already approved.'}, status=status.HTTP_400_BAD_REQUEST)

        if milestone.stage == Milestone.Stage.FINAL_VIDEO:
            draft_ms = collab.milestones.filter(stage=Milestone.Stage.DRAFT_SCRIPT).first()
            if draft_ms and draft_ms.status != Milestone.Status.APPROVED:
                return Response(
                    {'detail': 'Draft Script (30%) must be approved before submitting Final Video (70%).'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        submission_url = (request.data.get('submission_url') or '').strip()
        if not submission_url:
            return Response({'detail': 'submission_url is required.'}, status=status.HTTP_400_BAD_REQUEST)

        milestone.submission_url = submission_url
        milestone.status = Milestone.Status.SUBMITTED
        milestone.save(update_fields=['submission_url', 'status', 'updated_at'])
        return Response(MilestoneSerializer(milestone).data, status=status.HTTP_200_OK)


class MilestoneReviewView(APIView):
    permission_classes = [IsBrand]

    @transaction.atomic
    def post(self, request, pk):
        milestone = get_object_or_404(
            Milestone.objects.select_for_update().select_related(
                'collaboration',
                'collaboration__campaign',
                'collaboration__campaign__brand',
                'collaboration__campaign__brand__user',
                'collaboration__creator',
                'collaboration__creator__user',
            ),
            pk=pk,
            collaboration__campaign__brand=request.user.brand_profile,
        )
        collab = milestone.collaboration

        if collab.status != Collaboration.Status.ACTIVE:
            return Response(
                {'detail': 'Milestones can only be reviewed on ACTIVE collaborations.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if collab.disputes.filter(status=Dispute.Status.OPEN).exists():
            return Response(
                {'detail': 'Cannot review milestones while a dispute is OPEN.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if milestone.status != Milestone.Status.SUBMITTED:
            return Response(
                {'detail': 'Only SUBMITTED milestones can be reviewed.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        action = (request.data.get('action') or '').lower()
        feedback_notes = (request.data.get('feedback_notes') or '').strip()

        if action not in ('approve', 'request_revision'):
            return Response(
                {'detail': 'Action must be "approve" or "request_revision".'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if action == 'request_revision':
            milestone.status = Milestone.Status.REVISION_REQUESTED
            milestone.feedback_notes = feedback_notes or 'Please revise and resubmit.'
            milestone.save(update_fields=['status', 'feedback_notes', 'updated_at'])
            return Response(CollaborationSerializer(collab).data, status=status.HTTP_200_OK)

        # Approve and release funds atomically with consistent lock ordering
        brand_user_id = collab.campaign.brand.user_id
        creator_user_id = collab.creator.user_id
        ordered_ids = sorted([brand_user_id, creator_user_id])
        locked_wallets = {
            w.user_id: w
            for w in Wallet.objects.select_for_update().filter(user_id__in=ordered_ids).order_by('id')
        }
        brand_wallet = locked_wallets[brand_user_id]
        creator_wallet = locked_wallets[creator_user_id]

        if brand_wallet.escrow_locked_balance < milestone.amount:
            return Response(
                {'detail': 'Escrow locked balance is insufficient for milestone release.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if milestone.stage == Milestone.Stage.DRAFT_SCRIPT:
            release_to_creator = milestone.amount
            brand_wallet.escrow_locked_balance -= milestone.amount
            creator_wallet.available_balance += release_to_creator
            tx_desc = (
                f"30% Draft Script milestone released for '{collab.campaign.title}' "
                f"(Gross INR {milestone.amount:,.2f})"
            )
        else:
            # FINAL_VIDEO: settle remaining 70% escrow, deduct 10% platform_fee, release net payout
            draft_ms = collab.milestones.filter(stage=Milestone.Stage.DRAFT_SCRIPT).first()
            if draft_ms and draft_ms.status != Milestone.Status.APPROVED:
                return Response(
                    {'detail': 'Draft Script (30%) must be approved before approving Final Video (70%).'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            release_to_creator = milestone.amount - collab.platform_fee
            if release_to_creator < Decimal('0.00'):
                release_to_creator = Decimal('0.00')

            brand_wallet.escrow_locked_balance -= milestone.amount
            creator_wallet.available_balance += release_to_creator
            tx_desc = (
                f"70% Final Video net payout released for '{collab.campaign.title}' "
                f"(Gross INR {milestone.amount:,.2f} minus 10% platform fee INR {collab.platform_fee:,.2f})"
            )

        brand_wallet.save(update_fields=['escrow_locked_balance', 'updated_at'])
        creator_wallet.save(update_fields=['available_balance', 'updated_at'])

        WalletTransaction.objects.create(
            wallet=creator_wallet,
            campaign=collab.campaign,
            tx_type=WalletTransaction.TxType.MILESTONE_RELEASE,
            amount=release_to_creator,
            description=tx_desc,
        )

        milestone.status = Milestone.Status.APPROVED
        if feedback_notes:
            milestone.feedback_notes = feedback_notes
        milestone.save(update_fields=['status', 'feedback_notes', 'updated_at'])

        if milestone.stage == Milestone.Stage.FINAL_VIDEO:
            collab.status = Collaboration.Status.COMPLETED
            collab.save(update_fields=['status'])
            _sync_campaign_completion(collab.campaign)

        return Response(CollaborationSerializer(collab).data, status=status.HTTP_200_OK)


class CollaborationDisputeView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        collab = get_object_or_404(
            Collaboration.objects.select_for_update().select_related(
                'campaign', 'campaign__brand', 'creator'
            ),
            pk=pk,
        )
        user = request.user
        is_party = (
            (user.role == 'BRAND' and collab.campaign.brand.user_id == user.id)
            or (user.role == 'CREATOR' and collab.creator.user_id == user.id)
        )
        if not is_party:
            return Response({'detail': 'Not authorized to raise a dispute on this collaboration.'}, status=status.HTTP_403_FORBIDDEN)

        if collab.status != Collaboration.Status.ACTIVE:
            return Response({'detail': 'Disputes can only be raised on ACTIVE collaborations.'}, status=status.HTTP_400_BAD_REQUEST)

        if collab.disputes.filter(status=Dispute.Status.OPEN).exists():
            return Response({'detail': 'An open dispute already exists for this collaboration.'}, status=status.HTTP_400_BAD_REQUEST)

        reason = (request.data.get('reason') or '').strip()
        if not reason:
            return Response({'detail': 'Dispute reason is required.'}, status=status.HTTP_400_BAD_REQUEST)

        dispute = Dispute.objects.create(
            collaboration=collab,
            raised_by=user,
            reason=reason,
            status=Dispute.Status.OPEN,
        )
        collab.campaign.status = Campaign.Status.DISPUTED
        collab.campaign.save(update_fields=['status'])
        return Response(DisputeSerializer(dispute).data, status=status.HTTP_201_CREATED)


class CollaborationInvoiceView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        collab = get_object_or_404(
            Collaboration.objects.select_related(
                'campaign', 'campaign__brand', 'campaign__brand__user', 'creator', 'creator__user'
            ).prefetch_related('milestones'),
            pk=pk,
        )
        user = request.user
        allowed = (
            user.role == 'ADMIN'
            or (user.role == 'BRAND' and collab.campaign.brand.user_id == user.id)
            or (user.role == 'CREATOR' and collab.creator.user_id == user.id)
        )
        if not allowed:
            return Response({'detail': 'Not authorized to download this invoice.'}, status=status.HTTP_403_FORBIDDEN)

        pdf_bytes = generate_collaboration_invoice_pdf(collab)
        response = HttpResponse(pdf_bytes, content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="influncnest_invoice_{collab.id}.pdf"'
        return response


class AdminOverviewView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        total_escrow_volume = (
            Collaboration.objects.filter(status__in=[Collaboration.Status.ACTIVE, Collaboration.Status.COMPLETED])
            .aggregate(total=Sum('agreed_amount'))['total']
            or Decimal('0.00')
        )
        platform_fees_earned = (
            Collaboration.objects.filter(status=Collaboration.Status.COMPLETED)
            .aggregate(total=Sum('platform_fee'))['total']
            or Decimal('0.00')
        )
        total_locked_escrow = (
            Wallet.objects.aggregate(total=Sum('escrow_locked_balance'))['total'] or Decimal('0.00')
        )
        pending_creators = CreatorProfile.objects.filter(kyc_status=CreatorProfile.KYCStatus.PENDING).select_related('user')
        all_creators = CreatorProfile.objects.select_related('user').order_by('kyc_status', '-followers_count')
        disputes = Dispute.objects.select_related(
            'collaboration', 'collaboration__campaign', 'collaboration__campaign__brand', 'collaboration__creator', 'raised_by'
        ).all()
        recent_transactions = WalletTransaction.objects.select_related('wallet__user', 'campaign').all()[:50]

        # Build niche breakdown for Recharts visualization
        niche_breakdown = []
        for niche_code, niche_label in CreatorProfile.Niche.choices:
            volume = (
                Collaboration.objects.filter(
                    campaign__niche=niche_code,
                    status__in=[Collaboration.Status.ACTIVE, Collaboration.Status.COMPLETED],
                ).aggregate(total=Sum('agreed_amount'))['total']
                or Decimal('0.00')
            )
            fees = (
                Collaboration.objects.filter(
                    campaign__niche=niche_code,
                    status=Collaboration.Status.COMPLETED,
                ).aggregate(total=Sum('platform_fee'))['total']
                or Decimal('0.00')
            )
            niche_breakdown.append({
                'niche': niche_label,
                'escrow_volume': float(volume),
                'platform_fees': float(fees),
            })

        return Response({
            'stats': {
                'total_escrow_volume': str(total_escrow_volume),
                'total_locked_escrow': str(total_locked_escrow),
                'platform_fees_earned': str(platform_fees_earned),
                'pending_kyc_count': pending_creators.count(),
                'open_disputes_count': disputes.filter(status=Dispute.Status.OPEN).count(),
                'active_collaborations_count': Collaboration.objects.filter(status=Collaboration.Status.ACTIVE).count(),
                'completed_collaborations_count': Collaboration.objects.filter(status=Collaboration.Status.COMPLETED).count(),
            },
            'chart_data': niche_breakdown,
            'pending_creators': CreatorDiscoverySerializer(pending_creators, many=True).data,
            'all_creators': CreatorDiscoverySerializer(all_creators, many=True).data,
            'disputes': DisputeSerializer(disputes, many=True).data,
            'transactions': WalletTransactionSerializer(recent_transactions, many=True).data,
        })


class AdminCreatorKYCView(APIView):
    permission_classes = [IsAdminRole]

    @transaction.atomic
    def patch(self, request, pk):
        creator = get_object_or_404(CreatorProfile.objects.select_related('user'), pk=pk)
        kyc_status = (request.data.get('kyc_status') or '').upper()
        if kyc_status not in (CreatorProfile.KYCStatus.VERIFIED, CreatorProfile.KYCStatus.REJECTED):
            return Response(
                {'detail': 'kyc_status must be VERIFIED or REJECTED.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        creator.kyc_status = kyc_status
        creator.save(update_fields=['kyc_status'])
        creator.user.is_verified = (kyc_status == CreatorProfile.KYCStatus.VERIFIED)
        creator.user.save(update_fields=['is_verified'])
        return Response(CreatorDiscoverySerializer(creator).data, status=status.HTTP_200_OK)


class AdminDisputeResolveView(APIView):
    permission_classes = [IsAdminRole]

    @transaction.atomic
    def post(self, request, pk):
        dispute = get_object_or_404(
            Dispute.objects.select_for_update().select_related(
                'collaboration',
                'collaboration__campaign',
                'collaboration__campaign__brand',
                'collaboration__campaign__brand__user',
                'collaboration__creator',
                'collaboration__creator__user',
            ),
            pk=pk,
        )
        if dispute.status != Dispute.Status.OPEN:
            return Response({'detail': 'Dispute is already resolved.'}, status=status.HTTP_400_BAD_REQUEST)

        resolution = (request.data.get('resolution') or '').lower()
        admin_notes = (request.data.get('admin_resolution') or '').strip()
        if resolution not in ('refund_brand', 'release_creator'):
            return Response(
                {'detail': 'resolution must be "refund_brand" or "release_creator".'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        collab = dispute.collaboration
        brand_user_id = collab.campaign.brand.user_id
        creator_user_id = collab.creator.user_id
        ordered_ids = sorted([brand_user_id, creator_user_id])
        locked_wallets = {
            w.user_id: w
            for w in Wallet.objects.select_for_update().filter(user_id__in=ordered_ids).order_by('id')
        }
        brand_wallet = locked_wallets[brand_user_id]
        creator_wallet = locked_wallets[creator_user_id]

        # Determine how much escrow remains locked for this collaboration
        unpaid_milestones = collab.milestones.exclude(status=Milestone.Status.APPROVED)
        remaining_escrow = sum((m.amount for m in unpaid_milestones), Decimal('0.00'))

        if brand_wallet.escrow_locked_balance < remaining_escrow:
            return Response(
                {'detail': 'Insufficient escrow balance on brand wallet to settle this dispute.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if resolution == 'refund_brand':
            brand_wallet.escrow_locked_balance -= remaining_escrow
            brand_wallet.available_balance += remaining_escrow
            brand_wallet.save(update_fields=['escrow_locked_balance', 'available_balance', 'updated_at'])

            WalletTransaction.objects.create(
                wallet=brand_wallet,
                campaign=collab.campaign,
                tx_type=WalletTransaction.TxType.REFUND,
                amount=remaining_escrow,
                description=f"Admin dispute #{dispute.id} arbitration refund for '{collab.campaign.title}'",
            )
            collab.status = Collaboration.Status.CANCELLED
            collab.save(update_fields=['status'])

            if collab.campaign.collaborations.filter(status=Collaboration.Status.ACTIVE).exists():
                collab.campaign.status = Campaign.Status.IN_PROGRESS
            else:
                collab.campaign.status = Campaign.Status.OPEN
            collab.campaign.save(update_fields=['status'])
            default_note = f"Refunded remaining escrow (INR {remaining_escrow:,.2f}) to Brand."
        else:
            # Release remaining escrow to creator minus 10% platform fee
            net_release = max(remaining_escrow - collab.platform_fee, Decimal('0.00'))
            brand_wallet.escrow_locked_balance -= remaining_escrow
            creator_wallet.available_balance += net_release
            brand_wallet.save(update_fields=['escrow_locked_balance', 'updated_at'])
            creator_wallet.save(update_fields=['available_balance', 'updated_at'])

            WalletTransaction.objects.create(
                wallet=creator_wallet,
                campaign=collab.campaign,
                tx_type=WalletTransaction.TxType.MILESTONE_RELEASE,
                amount=net_release,
                description=(
                    f"Admin dispute #{dispute.id} arbitration release for '{collab.campaign.title}' "
                    f"(Net INR {net_release:,.2f} after platform fee)"
                ),
            )
            unpaid_milestones.update(status=Milestone.Status.APPROVED)
            collab.status = Collaboration.Status.COMPLETED
            collab.save(update_fields=['status'])
            collab.campaign.status = Campaign.Status.COMPLETED
            collab.campaign.save(update_fields=['status'])
            default_note = f"Released INR {net_release:,.2f} net escrow payout to Creator."

        dispute.status = Dispute.Status.RESOLVED
        dispute.admin_resolution = admin_notes or default_note
        dispute.save(update_fields=['status', 'admin_resolution'])

        return Response(DisputeSerializer(dispute).data, status=status.HTTP_200_OK)
