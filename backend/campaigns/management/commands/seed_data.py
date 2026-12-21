from datetime import timedelta
from decimal import Decimal
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from accounts.models import BrandProfile, CreatorProfile, User, Wallet
from campaigns.models import Campaign, Collaboration, Dispute, Milestone, WalletTransaction


class Command(BaseCommand):
    help = 'Seed INFLUN‘C’NEST database with demo Admin, Brands, Creators, Campaigns, Collaborations, and Disputes.'

    @transaction.atomic
    def handle(self, *args, **options):
        self.stdout.write('Cleaning existing demo data...')
        Dispute.objects.all().delete()
        Milestone.objects.all().delete()
        Collaboration.objects.all().delete()
        WalletTransaction.objects.all().delete()
        Campaign.objects.all().delete()
        CreatorProfile.objects.all().delete()
        BrandProfile.objects.all().delete()
        Wallet.objects.all().delete()
        User.objects.all().delete()

        today = timezone.localdate()

        # 1. Admin User
        admin_user = User.objects.create_superuser(
            email='admin@influncnest.com',
            full_name='INFLUN‘C’NEST Escrow Admin',
            password='Admin@123',
        )
        self.stdout.write(f'Created Admin: {admin_user.email}')

        # 2. Four Brands (each seeded with INR 2,50,000 available balance)
        brands_spec = [
            {
                'email': 'brand@technova.in',
                'full_name': 'Vikrant Mehta',
                'company_name': 'TechNova',
                'industry': 'Consumer Electronics & AI Hardware',
                'website': 'https://technova.example.in',
                'gst_number': '27AABCT1234F1Z5',
            },
            {
                'email': 'brand@fitfuel.in',
                'full_name': 'Rhea Sharma',
                'company_name': 'FitFuel',
                'industry': 'Sports Nutrition & Wellness',
                'website': 'https://fitfuel.example.in',
                'gst_number': '29AABCF5678G1Z2',
            },
            {
                'email': 'brand@flavorbox.in',
                'full_name': 'Karan Bedi',
                'company_name': 'FlavorBox',
                'industry': 'Artisanal Food & Cold Brew',
                'website': 'https://flavorbox.example.in',
                'gst_number': '07AABCF9012H1Z9',
            },
            {
                'email': 'brand@finedge.in',
                'full_name': 'Nandini Rao',
                'company_name': 'FinEdge',
                'industry': 'WealthTech & Digital Banking',
                'website': 'https://finedge.example.in',
                'gst_number': '27AABCF3456J1Z1',
            },
        ]

        brands = {}
        for spec in brands_spec:
            user = User.objects.create_user(
                email=spec['email'],
                full_name=spec['full_name'],
                password='Brand@123',
                role='BRAND',
                is_verified=True,
            )
            profile = BrandProfile.objects.create(
                user=user,
                company_name=spec['company_name'],
                industry=spec['industry'],
                website=spec['website'],
                gst_number=spec['gst_number'],
            )
            wallet = user.wallet
            wallet.available_balance = Decimal('250000.00')
            wallet.save(update_fields=['available_balance', 'updated_at'])
            WalletTransaction.objects.create(
                wallet=wallet,
                tx_type=WalletTransaction.TxType.DEPOSIT,
                amount=Decimal('250000.00'),
                description=f"Opening corporate escrow funding for {spec['company_name']}",
            )
            brands[spec['company_name']] = profile

        # 3. Twelve Creators (10 VERIFIED, 2 PENDING)
        creators_spec = [
            ('aarav.tech@influncnest.com', 'Aarav Mehta', 'TechWithAarav', 'TECH', 'YOUTUBE', 'https://youtube.com/@techwithaarav', 420000, '6.40', '45000.00', 'VERIFIED'),
            ('diya.gadgets@influncnest.com', 'Diya Kapoor', 'DiyaUnboxed', 'TECH', 'INSTAGRAM', 'https://instagram.com/diyaunboxed', 280000, '5.80', '32000.00', 'VERIFIED'),
            ('kabir.code@influncnest.com', 'Kabir Nair', 'KabirDevLab', 'TECH', 'YOUTUBE', 'https://youtube.com/@kabirdevlab', 190000, '7.20', '28000.00', 'PENDING'),
            ('rohan.eats@influncnest.com', 'Rohan Verma', 'SpiceTrailRohan', 'FOOD', 'INSTAGRAM', 'https://instagram.com/spicetrailrohan', 510000, '6.90', '40000.00', 'VERIFIED'),
            ('meera.kitchen@influncnest.com', 'Meera Iyer', 'MeeraCooksClean', 'FOOD', 'YOUTUBE', 'https://youtube.com/@meeracooksclean', 340000, '5.50', '35000.00', 'VERIFIED'),
            ('vikram.fit@influncnest.com', 'Vikram Rathore', 'IronVikram', 'FITNESS', 'YOUTUBE', 'https://youtube.com/@ironvikram', 610000, '7.40', '55000.00', 'VERIFIED'),
            ('ananya.yoga@influncnest.com', 'Ananya Joshi', 'FlowWithAnanya', 'FITNESS', 'INSTAGRAM', 'https://instagram.com/flowwithananya', 295000, '6.20', '30000.00', 'VERIFIED'),
            ('siddharth.fin@influncnest.com', 'Siddharth Rao', 'RupeeWiseSid', 'FINANCE', 'YOUTUBE', 'https://youtube.com/@rupeewisesid', 480000, '8.10', '60000.00', 'VERIFIED'),
            ('nisha.wealth@influncnest.com', 'Nisha Kulkarni', 'NishaInvests', 'FINANCE', 'INSTAGRAM', 'https://instagram.com/nishainvests', 220000, '6.70', '36000.00', 'VERIFIED'),
            ('tara.living@influncnest.com', 'Tara Sen', 'MinimalTara', 'LIFESTYLE', 'INSTAGRAM', 'https://instagram.com/minimaltara', 390000, '5.90', '38000.00', 'VERIFIED'),
            ('arjun.vlogs@influncnest.com', 'Arjun Malhotra', 'ArjunDailyNest', 'LIFESTYLE', 'YOUTUBE', 'https://youtube.com/@arjundailynest', 260000, '5.10', '29000.00', 'VERIFIED'),
            ('zoya.tastes@influncnest.com', 'Zoya Khan', 'ZoyaBites', 'FOOD', 'INSTAGRAM', 'https://instagram.com/zoyabites', 145000, '6.50', '22000.00', 'PENDING'),
        ]

        creators = {}
        for email, full_name, display_name, niche, platform, url, followers, eng, price, kyc in creators_spec:
            user = User.objects.create_user(
                email=email,
                full_name=full_name,
                password='Creator@123',
                role='CREATOR',
                is_verified=(kyc == 'VERIFIED'),
            )
            cp = CreatorProfile.objects.create(
                user=user,
                display_name=display_name,
                niche=niche,
                platform=platform,
                channel_url=url,
                followers_count=followers,
                engagement_rate=Decimal(eng),
                base_price=Decimal(price),
                kyc_status=kyc,
            )
            creators[display_name] = cp

        # 4. Five Campaigns
        c1 = Campaign.objects.create(
            brand=brands['TechNova'],
            title='NovaBook Pro AI Laptop Launch',
            description='Deep-dive creator review showcasing on-device AI workflows, battery endurance, and creator benchmarks.',
            niche='TECH',
            total_budget=Decimal('120000.00'),
            deadline=today + timedelta(days=25),
            status=Campaign.Status.IN_PROGRESS,
        )
        c2 = Campaign.objects.create(
            brand=brands['FitFuel'],
            title='Whey Isolate Summer Shred Challenge',
            description='30-day macro tracking and post-workout recovery integration reel + full YouTube breakdown.',
            niche='FITNESS',
            total_budget=Decimal('90000.00'),
            deadline=today + timedelta(days=10),
            status=Campaign.Status.COMPLETED,
        )
        c3 = Campaign.objects.create(
            brand=brands['FlavorBox'],
            title='Artisanal Cold Brew Tasting Reel Series',
            description='High-aesthetic recipe & blind taste test highlighting single-origin roast notes.',
            niche='FOOD',
            total_budget=Decimal('80000.00'),
            deadline=today + timedelta(days=15),
            status=Campaign.Status.DISPUTED,
        )
        c4 = Campaign.objects.create(
            brand=brands['FinEdge'],
            title='Zero-Fee SIP Mutual Fund Explainer',
            description='Educational breakdown of automated index investing and tax-saving ELSS comparisons.',
            niche='FINANCE',
            total_budget=Decimal('100000.00'),
            deadline=today + timedelta(days=30),
            status=Campaign.Status.OPEN,
        )
        c5 = Campaign.objects.create(
            brand=brands['TechNova'],
            title='Minimalist Creator Desk Ecosystem Tour',
            description='Clean desk setup feature integrating NovaDock Thunderbolt hub and wireless peripherals.',
            niche='LIFESTYLE',
            total_budget=Decimal('75000.00'),
            deadline=today + timedelta(days=35),
            status=Campaign.Status.OPEN,
        )

        # Helper to record escrow funding on top of the 2,50,000 available demo balance
        def fund_extra_for_seed(brand_profile, amount, campaign, desc):
            w = brand_profile.user.wallet
            w.available_balance += amount
            w.save(update_fields=['available_balance', 'updated_at'])
            WalletTransaction.objects.create(
                wallet=w,
                campaign=campaign,
                tx_type=WalletTransaction.TxType.DEPOSIT,
                amount=amount,
                description=desc,
            )

        # Collab 1 (ACTIVE): TechNova <-> TechWithAarav (30% approved & paid, 70% SUBMITTED awaiting Brand approval)
        amount1 = Decimal('50000.00')
        fund_extra_for_seed(brands['TechNova'], amount1, c1, 'Campaign escrow top-up for NovaBook Pro launch')
        w_tn = brands['TechNova'].user.wallet
        w_tn.available_balance -= amount1
        w_tn.escrow_locked_balance += Decimal('35000.00')  # 15k already released, 35k remaining in escrow
        w_tn.save(update_fields=['available_balance', 'escrow_locked_balance', 'updated_at'])
        WalletTransaction.objects.create(
            wallet=w_tn,
            campaign=c1,
            tx_type=WalletTransaction.TxType.ESCROW_LOCK,
            amount=amount1,
            description="100% Escrow locked for TechWithAarav on 'NovaBook Pro AI Laptop Launch'",
        )
        w_aarav = creators['TechWithAarav'].user.wallet
        w_aarav.available_balance += Decimal('15000.00')
        w_aarav.save(update_fields=['available_balance', 'updated_at'])
        WalletTransaction.objects.create(
            wallet=w_aarav,
            campaign=c1,
            tx_type=WalletTransaction.TxType.MILESTONE_RELEASE,
            amount=Decimal('15000.00'),
            description="30% Draft Script milestone released for 'NovaBook Pro AI Laptop Launch'",
        )
        collab1 = Collaboration.objects.create(
            campaign=c1,
            creator=creators['TechWithAarav'],
            agreed_amount=amount1,
            platform_fee=Decimal('5000.00'),
            status=Collaboration.Status.ACTIVE,
        )
        Milestone.objects.create(
            collaboration=collab1,
            stage=Milestone.Stage.DRAFT_SCRIPT,
            percentage=30,
            amount=Decimal('15000.00'),
            submission_url='https://docs.google.com/document/d/novabook-script-v1',
            feedback_notes='Crisp benchmark hook and accurate NPU specs. Approved!',
            status=Milestone.Status.APPROVED,
        )
        Milestone.objects.create(
            collaboration=collab1,
            stage=Milestone.Stage.FINAL_VIDEO,
            percentage=70,
            amount=Decimal('35000.00'),
            submission_url='https://youtu.be/novabook-pro-full-review-demo',
            feedback_notes='',
            status=Milestone.Status.SUBMITTED,
        )

        # Collab 2 (COMPLETED): FitFuel <-> IronVikram (100% settled, 10% fee deducted)
        amount2 = Decimal('55000.00')
        fund_extra_for_seed(brands['FitFuel'], amount2, c2, 'Campaign escrow funding for Summer Shred Challenge')
        w_ff = brands['FitFuel'].user.wallet
        w_ff.available_balance -= amount2
        w_ff.save(update_fields=['available_balance', 'updated_at'])
        WalletTransaction.objects.create(
            wallet=w_ff,
            campaign=c2,
            tx_type=WalletTransaction.TxType.ESCROW_LOCK,
            amount=amount2,
            description="100% Escrow locked for IronVikram on 'Whey Isolate Summer Shred Challenge'",
        )
        w_vikram = creators['IronVikram'].user.wallet
        w_vikram.available_balance += Decimal('49500.00')
        w_vikram.save(update_fields=['available_balance', 'updated_at'])
        WalletTransaction.objects.create(
            wallet=w_vikram,
            campaign=c2,
            tx_type=WalletTransaction.TxType.MILESTONE_RELEASE,
            amount=Decimal('16500.00'),
            description="30% Draft Script milestone released for 'Whey Isolate Summer Shred Challenge'",
        )
        WalletTransaction.objects.create(
            wallet=w_vikram,
            campaign=c2,
            tx_type=WalletTransaction.TxType.MILESTONE_RELEASE,
            amount=Decimal('33000.00'),
            description="70% Final Video net payout released (Gross INR 38,500.00 minus 10% fee INR 5,500.00)",
        )
        collab2 = Collaboration.objects.create(
            campaign=c2,
            creator=creators['IronVikram'],
            agreed_amount=amount2,
            platform_fee=Decimal('5500.00'),
            status=Collaboration.Status.COMPLETED,
        )
        Milestone.objects.create(
            collaboration=collab2,
            stage=Milestone.Stage.DRAFT_SCRIPT,
            percentage=30,
            amount=Decimal('16500.00'),
            submission_url='https://docs.google.com/document/d/fitfuel-shred-script',
            feedback_notes='Strong macro breakdown.',
            status=Milestone.Status.APPROVED,
        )
        Milestone.objects.create(
            collaboration=collab2,
            stage=Milestone.Stage.FINAL_VIDEO,
            percentage=70,
            amount=Decimal('38500.00'),
            submission_url='https://youtu.be/fitfuel-whey-shred-final',
            feedback_notes='Outstanding production and CTA placement.',
            status=Milestone.Status.APPROVED,
        )

        # Collab 3 (ACTIVE + OPEN DISPUTE): FlavorBox <-> SpiceTrailRohan
        amount3 = Decimal('40000.00')
        fund_extra_for_seed(brands['FlavorBox'], amount3, c3, 'Campaign escrow funding for Cold Brew Series')
        w_fb = brands['FlavorBox'].user.wallet
        w_fb.available_balance -= amount3
        w_fb.escrow_locked_balance += Decimal('28000.00')  # 12k released on Stage 1, 28k locked pending dispute
        w_fb.save(update_fields=['available_balance', 'escrow_locked_balance', 'updated_at'])
        WalletTransaction.objects.create(
            wallet=w_fb,
            campaign=c3,
            tx_type=WalletTransaction.TxType.ESCROW_LOCK,
            amount=amount3,
            description="100% Escrow locked for SpiceTrailRohan on 'Artisanal Cold Brew Tasting Reel Series'",
        )
        w_rohan = creators['SpiceTrailRohan'].user.wallet
        w_rohan.available_balance += Decimal('12000.00')
        w_rohan.save(update_fields=['available_balance', 'updated_at'])
        WalletTransaction.objects.create(
            wallet=w_rohan,
            campaign=c3,
            tx_type=WalletTransaction.TxType.MILESTONE_RELEASE,
            amount=Decimal('12000.00'),
            description="30% Draft Script milestone released for 'Artisanal Cold Brew Tasting Reel Series'",
        )
        collab3 = Collaboration.objects.create(
            campaign=c3,
            creator=creators['SpiceTrailRohan'],
            agreed_amount=amount3,
            platform_fee=Decimal('4000.00'),
            status=Collaboration.Status.ACTIVE,
        )
        Milestone.objects.create(
            collaboration=collab3,
            stage=Milestone.Stage.DRAFT_SCRIPT,
            percentage=30,
            amount=Decimal('12000.00'),
            submission_url='https://docs.google.com/document/d/flavorbox-reel-storyboard',
            feedback_notes='Storyboard approved.',
            status=Milestone.Status.APPROVED,
        )
        Milestone.objects.create(
            collaboration=collab3,
            stage=Milestone.Stage.FINAL_VIDEO,
            percentage=70,
            amount=Decimal('28000.00'),
            submission_url='https://instagram.com/reel/coldbrew-cut-v1',
            feedback_notes='Brand requested lighting reshoot and label close-up.',
            status=Milestone.Status.REVISION_REQUESTED,
        )
        Dispute.objects.create(
            collaboration=collab3,
            raised_by=brands['FlavorBox'].user,
            reason='Final reel omitted mandatory single-origin packaging close-up after two revision cycles.',
            status=Dispute.Status.OPEN,
        )

        # Collab 4 (ACTIVE): TechNova <-> MinimalTara on Campaign 5 (both milestones pending)
        amount4 = Decimal('38000.00')
        fund_extra_for_seed(brands['TechNova'], amount4, c5, 'Campaign escrow top-up for Minimalist Desk Tour')
        w_tn.refresh_from_db()
        w_tn.available_balance -= amount4
        w_tn.escrow_locked_balance += amount4
        w_tn.save(update_fields=['available_balance', 'escrow_locked_balance', 'updated_at'])
        WalletTransaction.objects.create(
            wallet=w_tn,
            campaign=c5,
            tx_type=WalletTransaction.TxType.ESCROW_LOCK,
            amount=amount4,
            description="100% Escrow locked for MinimalTara on 'Minimalist Creator Desk Ecosystem Tour'",
        )
        collab4 = Collaboration.objects.create(
            campaign=c5,
            creator=creators['MinimalTara'],
            agreed_amount=amount4,
            platform_fee=Decimal('3800.00'),
            status=Collaboration.Status.ACTIVE,
        )
        Milestone.objects.create(
            collaboration=collab4,
            stage=Milestone.Stage.DRAFT_SCRIPT,
            percentage=30,
            amount=Decimal('11400.00'),
            status=Milestone.Status.PENDING,
        )
        Milestone.objects.create(
            collaboration=collab4,
            stage=Milestone.Stage.FINAL_VIDEO,
            percentage=70,
            amount=Decimal('26600.00'),
            status=Milestone.Status.PENDING,
        )

        # Collab 5 (INVITED): FinEdge -> RupeeWiseSid + TechNova -> TechWithAarav invite on Campaign 5
        Collaboration.objects.create(
            campaign=c4,
            creator=creators['RupeeWiseSid'],
            agreed_amount=Decimal('60000.00'),
            platform_fee=Decimal('6000.00'),
            status=Collaboration.Status.INVITED,
        )
        Collaboration.objects.create(
            campaign=c5,
            creator=creators['TechWithAarav'],
            agreed_amount=Decimal('45000.00'),
            platform_fee=Decimal('4500.00'),
            status=Collaboration.Status.INVITED,
        )

        self.stdout.write(self.style.SUCCESS(
            'Seeded INFLUN‘C’NEST successfully: 1 Admin, 4 Brands, 12 Creators, 5 Campaigns, 6 Collaborations, 1 Open Dispute.'
        ))
