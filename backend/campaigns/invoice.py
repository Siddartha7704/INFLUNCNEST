from decimal import Decimal
from io import BytesIO
from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


NAVY = colors.HexColor('#0F172A')
AMBER = colors.HexColor('#F59E0B')
EMERALD = colors.HexColor('#10B981')
IVORY = colors.HexColor('#FAF9F6')
SLATE = colors.HexColor('#475569')
BORDER = colors.HexColor('#E2E8F0')


def fmt_inr(amount):
    val = Decimal(amount).quantize(Decimal('0.01'))
    return f"INR {val:,.2f}"


def generate_collaboration_invoice_pdf(collaboration):
    """Build an itemized ReportLab PDF settlement invoice for a collaboration."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"INFLUNCNEST Invoice #{collaboration.id}",
    )

    styles = getSampleStyleSheet()
    brand_title = ParagraphStyle(
        'BrandTitle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=20,
        textColor=colors.white,
        spaceAfter=2,
    )
    brand_sub = ParagraphStyle(
        'BrandSub',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        textColor=colors.HexColor('#CBD5E1'),
    )
    section_head = ParagraphStyle(
        'SectionHead',
        parent=styles['Heading3'],
        fontName='Helvetica-Bold',
        fontSize=11,
        textColor=NAVY,
        spaceBefore=8,
        spaceAfter=4,
    )
    normal = ParagraphStyle(
        'Body',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9.5,
        textColor=NAVY,
        leading=13,
    )
    muted = ParagraphStyle(
        'Muted',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8.5,
        textColor=SLATE,
        leading=12,
    )

    brand = collaboration.campaign.brand
    creator = collaboration.creator
    milestones = list(collaboration.milestones.order_by('percentage', 'id'))
    net_payout = (Decimal(collaboration.agreed_amount) - Decimal(collaboration.platform_fee)).quantize(Decimal('0.01'))
    gst_component = (Decimal(collaboration.platform_fee) * Decimal('0.18')).quantize(Decimal('0.01'))

    elements = []

    # Header Banner
    header_data = [
        [
            Paragraph("INFLUN'C'NEST", brand_title),
            Paragraph(
                f"<b>ESCROW SETTLEMENT INVOICE</b><br/>"
                f"Invoice No: INV-NCN-{collaboration.id:05d}<br/>"
                f"Issued: {timezone.localtime(timezone.now()).strftime('%d %b %Y, %H:%M IST')}<br/>"
                f"Status: {collaboration.status}",
                ParagraphStyle('RightHeader', parent=brand_sub, alignment=2, textColor=colors.white),
            ),
        ],
        [
            Paragraph("Empowering Creators. Protecting Brands — 30% / 70% Escrow Shield", brand_sub),
            Paragraph("", brand_sub),
        ],
    ]
    header_table = Table(header_data, colWidths=[105 * mm, 69 * mm])
    header_table.setStyle(
        TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), NAVY),
            ('SPAN', (0, 1), (1, 1)),
            ('LEFTPADDING', (0, 0), (-1, -1), 12),
            ('RIGHTPADDING', (0, 0), (-1, -1), 12),
            ('TOPPADDING', (0, 0), (-1, 0), 12),
            ('BOTTOMPADDING', (0, 1), (-1, 1), 10),
            ('LINEBELOW', (0, 1), (-1, 1), 3, AMBER),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ])
    )
    elements.append(header_table)
    elements.append(Spacer(1, 10))

    # Parties & Campaign Grid
    parties_data = [
        [
            Paragraph("<b>SPONSOR BRAND</b>", muted),
            Paragraph("<b>CREATOR PARTNER</b>", muted),
        ],
        [
            Paragraph(
                f"<b>{brand.company_name}</b><br/>"
                f"Industry: {brand.industry or 'N/A'}<br/>"
                f"GSTIN: {brand.gst_number or 'Unregistered / Pending'}<br/>"
                f"Email: {brand.user.email}",
                normal,
            ),
            Paragraph(
                f"<b>{creator.display_name}</b> ({creator.user.full_name})<br/>"
                f"Platform: {creator.platform} | Niche: {creator.niche}<br/>"
                f"KYC Status: {creator.kyc_status}<br/>"
                f"Email: {creator.user.email}",
                normal,
            ),
        ],
    ]
    parties_table = Table(parties_data, colWidths=[87 * mm, 87 * mm])
    parties_table.setStyle(
        TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), IVORY),
            ('BOX', (0, 0), (-1, -1), 0.75, BORDER),
            ('LINEAFTER', (0, 0), (0, -1), 0.75, BORDER),
            ('LEFTPADDING', (0, 0), (-1, -1), 10),
            ('RIGHTPADDING', (0, 0), (-1, -1), 10),
            ('TOPPADDING', (0, 0), (-1, -1), 7),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 7),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ])
    )
    elements.append(parties_table)
    elements.append(Spacer(1, 8))

    elements.append(Paragraph("Campaign Reference", section_head))
    camp_info = Paragraph(
        f"<b>Campaign:</b> {collaboration.campaign.title} (#{collaboration.campaign.id}) &nbsp;&nbsp;|&nbsp;&nbsp; "
        f"<b>Niche:</b> {collaboration.campaign.niche} &nbsp;&nbsp;|&nbsp;&nbsp; "
        f"<b>Deadline:</b> {collaboration.campaign.deadline.strftime('%d %b %Y')}",
        normal,
    )
    elements.append(camp_info)
    elements.append(Spacer(1, 8))

    # Milestones Table
    elements.append(Paragraph("Milestone Escrow Breakdown (30% / 70% Split)", section_head))
    ms_rows = [['Stage', 'Split %', 'Status', 'Last Updated', 'Gross Amount']]
    if milestones:
        for ms in milestones:
            stage_label = 'Draft Script (Stage 1)' if ms.stage == 'DRAFT_SCRIPT' else 'Final Video (Stage 2)'
            ms_rows.append([
                stage_label,
                f"{ms.percentage}%",
                ms.status,
                timezone.localtime(ms.updated_at).strftime('%d %b %Y %H:%M'),
                fmt_inr(ms.amount),
            ])
    else:
        ms_rows.append(['Awaiting Creator Acceptance', '-', collaboration.status, '-', fmt_inr(collaboration.agreed_amount)])

    ms_table = Table(ms_rows, colWidths=[50 * mm, 20 * mm, 38 * mm, 36 * mm, 30 * mm])
    ms_table.setStyle(
        TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), NAVY),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 8.5),
            ('ALIGN', (1, 0), (1, -1), 'CENTER'),
            ('ALIGN', (-1, 0), (-1, -1), 'RIGHT'),
            ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, IVORY]),
            ('LEFTPADDING', (0, 0), (-1, -1), 7),
            ('RIGHTPADDING', (0, 0), (-1, -1), 7),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ])
    )
    elements.append(ms_table)
    elements.append(Spacer(1, 10))

    # Financial Summary Table
    elements.append(Paragraph("Settlement & Platform Fee Summary", section_head))
    summary_rows = [
        ['Agreed Sponsorship Escrow Value (100%)', fmt_inr(collaboration.agreed_amount)],
        ['INFLUN\'C\'NEST Platform Escrow Fee (10% of Agreed Amount)', f"- {fmt_inr(collaboration.platform_fee)}"],
        ['Informational GST Component (18% inclusive inside Platform Fee)', fmt_inr(gst_component)],
        ['Net Creator Settlement Payout (90%)', fmt_inr(net_payout)],
    ]
    summary_table = Table(summary_rows, colWidths=[124 * mm, 50 * mm])
    summary_table.setStyle(
        TableStyle([
            ('FONTSIZE', (0, 0), (-1, -1), 9.5),
            ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
            ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
            ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor('#ECFDF5')),
            ('TEXTCOLOR', (0, -1), (-1, -1), colors.HexColor('#065F46')),
            ('FONTNAME', (0, -1), (-1, -1), 'Helvetica-Bold'),
            ('LEFTPADDING', (0, 0), (-1, -1), 9),
            ('RIGHTPADDING', (0, 0), (-1, -1), 9),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ])
    )
    elements.append(summary_table)
    elements.append(Spacer(1, 16))

    elements.append(
        Paragraph(
            "This is a system-generated escrow settlement statement from INFLUN'C'NEST. "
            "All funds are held in atomic transactional escrow until milestone verification is completed.",
            muted,
        )
    )

    doc.build(elements)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes
