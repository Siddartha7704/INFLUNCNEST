from django.contrib import admin
from .models import Campaign, Collaboration, Dispute, Milestone, WalletTransaction

admin.site.register(Campaign)
admin.site.register(Collaboration)
admin.site.register(Milestone)
admin.site.register(Dispute)
admin.site.register(WalletTransaction)
