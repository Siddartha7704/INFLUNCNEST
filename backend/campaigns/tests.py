from datetime import timedelta
from decimal import Decimal
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import User


class EscrowEndToEndTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_superuser(
            email='testadmin@influncnest.com',
            full_name='Test Admin',
            password='Password@123',
        )

    def test_full_30_70_escrow_lifecycle_and_invoice(self):
        # 1. Register Brand
        res = self.client.post('/api/auth/register/', {
            'email': 'brand@testco.in',
            'full_name': 'Brand Owner',
            'password': 'Password@123',
            'role': 'BRAND',
            'company_name': 'TestCo',
            'industry': 'Tech',
            'gst_number': '27AABCT1111F1Z5',
        }, format='json')
        self.assertEqual(res.status_code, 201)
        brand_token = res.data['access']

        # 2. Register Creator
        res = self.client.post('/api/auth/register/', {
            'email': 'creator@testco.in',
            'full_name': 'Creator One',
            'password': 'Password@123',
            'role': 'CREATOR',
            'display_name': 'CreatorOneYT',
            'niche': 'TECH',
            'platform': 'YOUTUBE',
            'followers_count': 150000,
            'engagement_rate': '6.50',
            'base_price': '40000.00',
        }, format='json')
        self.assertEqual(res.status_code, 201)
        creator_token = res.data['access']
        creator_profile_id = res.data['user']['creator_profile']['id']

        # 3. Admin verifies Creator KYC
        self.client.force_authenticate(user=self.admin)
        res = self.client.patch(f'/api/admin/creators/{creator_profile_id}/kyc/', {
            'kyc_status': 'VERIFIED',
        }, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['kyc_status'], 'VERIFIED')

        # 4. Brand deposits INR 100,000, discovers creator, creates campaign, invites
        self.client.force_authenticate(user=None)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {brand_token}')
        res = self.client.post('/api/wallet/deposit/', {'amount': '100000.00'}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(Decimal(res.data['available_balance']), Decimal('100000.00'))

        res = self.client.get('/api/creators/?niche=TECH')
        self.assertEqual(res.status_code, 200)
        self.assertTrue(len(res.data) >= 1)
        self.assertIn('match_score', res.data[0])

        res = self.client.post('/api/campaigns/', {
            'title': 'Launch Video Campaign',
            'description': 'Full product walkthrough',
            'niche': 'TECH',
            'total_budget': '60000.00',
            'deadline': str(timezone.localdate() + timedelta(days=14)),
        }, format='json')
        self.assertEqual(res.status_code, 201)
        campaign_id = res.data['id']

        res = self.client.post(f'/api/campaigns/{campaign_id}/invite/', {
            'creator_id': creator_profile_id,
            'agreed_amount': '50000.00',
        }, format='json')
        self.assertEqual(res.status_code, 201)
        collab_id = res.data['id']
        self.assertEqual(Decimal(res.data['platform_fee']), Decimal('5000.00'))

        # 5. Creator accepts -> 100% locked (50,000) & 2 milestones created
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {creator_token}')
        res = self.client.post(f'/api/collaborations/{collab_id}/respond/', {'action': 'accept'}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['status'], 'ACTIVE')
        self.assertEqual(len(res.data['milestones']), 2)
        draft_ms, final_ms = res.data['milestones']

        # 6. Creator submits Draft Script -> Brand approves 30% (15,000)
        res = self.client.post(f"/api/milestones/{draft_ms['id']}/submit/", {
            'submission_url': 'https://docs.google.com/document/d/script',
        }, format='json')
        self.assertEqual(res.status_code, 200)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {brand_token}')
        res = self.client.post(f"/api/milestones/{draft_ms['id']}/review/", {
            'action': 'approve',
            'feedback_notes': 'Great script!',
        }, format='json')
        self.assertEqual(res.status_code, 200)

        # 7. Creator submits Final Video -> Brand approves 70% (35,000 - 5,000 fee = 30,000 net)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {creator_token}')
        res = self.client.post(f"/api/milestones/{final_ms['id']}/submit/", {
            'submission_url': 'https://youtu.be/final-video',
        }, format='json')
        self.assertEqual(res.status_code, 200)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {brand_token}')
        res = self.client.post(f"/api/milestones/{final_ms['id']}/review/", {
            'action': 'approve',
            'feedback_notes': 'Awesome cut!',
        }, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['status'], 'COMPLETED')

        # Check final wallets: Brand 50k avail / 0 escrow; Creator 45k avail (15k + 30k)
        res = self.client.get('/api/wallet/')
        self.assertEqual(Decimal(res.data['available_balance']), Decimal('50000.00'))
        self.assertEqual(Decimal(res.data['escrow_locked_balance']), Decimal('0.00'))

        # PDF Invoice
        res = self.client.get(f'/api/collaborations/{collab_id}/invoice/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res['Content-Type'], 'application/pdf')
        self.assertTrue(res.content.startswith(b'%PDF-'))

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {creator_token}')
        res = self.client.get('/api/wallet/')
        self.assertEqual(Decimal(res.data['available_balance']), Decimal('45000.00'))

        # Creator withdraws 20k
        res = self.client.post('/api/wallet/withdraw/', {'amount': '20000.00'}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(Decimal(res.data['available_balance']), Decimal('25000.00'))

    def test_dispute_and_admin_refund(self):
        # Create Brand & Creator
        b_res = self.client.post('/api/auth/register/', {
            'email': 'b2@test.in', 'full_name': 'B2', 'password': 'Password@123',
            'role': 'BRAND', 'company_name': 'B2Corp',
        }, format='json')
        c_res = self.client.post('/api/auth/register/', {
            'email': 'c2@test.in', 'full_name': 'C2', 'password': 'Password@123',
            'role': 'CREATOR', 'display_name': 'C2Creator',
        }, format='json')
        b_tok, c_tok = b_res.data['access'], c_res.data['access']
        c_id = c_res.data['user']['creator_profile']['id']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {b_tok}')
        self.client.post('/api/wallet/deposit/', {'amount': '50000.00'}, format='json')
        camp = self.client.post('/api/campaigns/', {
            'title': 'Dispute Camp', 'description': 'Test', 'niche': 'FOOD',
            'total_budget': '20000.00', 'deadline': str(timezone.localdate() + timedelta(days=5)),
        }, format='json').data
        collab = self.client.post(f"/api/campaigns/{camp['id']}/invite/", {
            'creator_id': c_id, 'agreed_amount': '20000.00',
        }, format='json').data

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {c_tok}')
        self.client.post(f"/api/collaborations/{collab['id']}/respond/", {'action': 'accept'}, format='json')

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {b_tok}')
        disp = self.client.post(f"/api/collaborations/{collab['id']}/dispute/", {
            'reason': 'Creator unresponsive',
        }, format='json').data

        self.client.credentials()
        self.client.force_authenticate(user=self.admin)
        res = self.client.post(f"/api/admin/disputes/{disp['id']}/resolve/", {
            'resolution': 'refund_brand',
            'admin_resolution': 'Full refund granted.',
        }, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['status'], 'RESOLVED')

        self.client.force_authenticate(user=None)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {b_tok}')
        w = self.client.get('/api/wallet/').data
        self.assertEqual(Decimal(w['available_balance']), Decimal('50000.00'))
        self.assertEqual(Decimal(w['escrow_locked_balance']), Decimal('0.00'))

    def test_creator_campaign_proposal_and_secure_admin_login(self):
        b_res = self.client.post('/api/auth/register/', {
            'email': 'b3@test.in', 'full_name': 'B3', 'password': 'Password@123',
            'role': 'BRAND', 'company_name': 'B3Brand',
        }, format='json')
        c_res = self.client.post('/api/auth/register/', {
            'email': 'c3@test.in', 'full_name': 'C3', 'password': 'Password@123',
            'role': 'CREATOR', 'display_name': 'C3Creator', 'base_price': '30000.00',
        }, format='json')
        b_tok, c_tok = b_res.data['access'], c_res.data['access']

        # Brand funds wallet & creates open campaign
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {b_tok}')
        self.client.post('/api/wallet/deposit/', {'amount': '60000.00'}, format='json')
        camp = self.client.post('/api/campaigns/', {
            'title': 'Creator Pitch Campaign', 'description': 'Open pitch', 'niche': 'TECH',
            'total_budget': '40000.00', 'deadline': str(timezone.localdate() + timedelta(days=10)),
        }, format='json').data

        # Creator views campaigns & sends promotion request
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {c_tok}')
        camps = self.client.get('/api/campaigns/').data
        self.assertEqual(len(camps), 1)

        applied = self.client.post(f"/api/campaigns/{camp['id']}/apply/", {
            'proposed_amount': '35000.00',
            'pitch_message': 'I can deliver a deep-dive 10-min review with studio b-roll.',
        }, format='json')
        self.assertEqual(applied.status_code, 201)
        self.assertEqual(applied.data['status'], 'APPLIED')
        self.assertEqual(applied.data['initiated_by'], 'CREATOR')
        collab_id = applied.data['id']

        # Brand accepts creator proposal -> locks escrow & creates milestones
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {b_tok}')
        accepted = self.client.post(f'/api/collaborations/{collab_id}/respond/', {'action': 'accept'}, format='json')
        self.assertEqual(accepted.status_code, 200)
        self.assertEqual(accepted.data['status'], 'ACTIVE')
        self.assertEqual(len(accepted.data['milestones']), 2)

        # Admin login blocks Brand/Creator (403) and permits Admin (200)
        self.client.credentials()
        deny = self.client.post('/api/auth/admin-login/', {
            'email': 'b3@test.in', 'password': 'Password@123',
        }, format='json')
        self.assertEqual(deny.status_code, 403)

        allow = self.client.post('/api/auth/admin-login/', {
            'email': 'testadmin@influncnest.com', 'password': 'Password@123',
        }, format='json')
        self.assertEqual(allow.status_code, 200)
        self.assertEqual(allow.data['user']['role'], 'ADMIN')
