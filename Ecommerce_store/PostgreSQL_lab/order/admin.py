from django.contrib import admin
from .models import Order, OrderItem

@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ['id', 'user_name', 'status', 'created_at']
    list_filter = ['status', 'created_at']

admin.site.register(OrderItem)
