from django.contrib import admin
from .models import BrandProfile, CreatorProfile, User, Wallet

admin.site.register(User)
admin.site.register(BrandProfile)
admin.site.register(CreatorProfile)
admin.site.register(Wallet)
