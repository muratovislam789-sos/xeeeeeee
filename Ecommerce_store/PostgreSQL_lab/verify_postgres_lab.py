import os
import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "store.settings")
django.setup()

from django.db import connection, transaction
from django.db.models import F, Sum
from django.contrib.auth import get_user_model
from main.models import Category, Product
from order.models import Order, OrderItem

with connection.cursor() as cursor:
    cursor.execute("SELECT current_database(), current_user")
    database_name, database_user = cursor.fetchone()

counts = {
    model.__name__: model.objects.count()
    for model in (Category, Product, Order, OrderItem)
}
expected = {"Category": 3, "Product": 14, "Order": 17, "OrderItem": 14}
if database_name != "shop_db" or database_user != "shop_user":
    raise SystemExit(f"Unexpected PostgreSQL connection: {database_name}, {database_user}")
if counts != expected:
    raise SystemExit(f"Data count mismatch: got {counts}; expected {expected}")

completed = OrderItem.objects.filter(order__status=Order.STATUS_COMPLETED)
sales = completed.aggregate(total=Sum(F("price") * F("quantity"), default=0))["total"]
if str(sales) not in {"1800", "1800.00"}:
    raise SystemExit(f"Completed sales mismatch: {sales}")

rank = list(
    completed.values("product__name").annotate(total_sold=Sum("quantity"))
    .order_by("-total_sold", "product_id")[:5]
)
if not rank or rank[0]["product__name"] != "Кабель ЛР" or rank[0]["total_sold"] != 2:
    raise SystemExit(f"Sales rating mismatch: {rank}")
if not Category.objects.filter(slug="empty-lr", categories__isnull=True).exists():
    raise SystemExit("The empty category did not survive import")
if not get_user_model().objects.filter(is_staff=True).exists():
    raise SystemExit("The staff account did not survive import")

product = Product.objects.get(slug="kabel-lr")
old_price = product.price
try:
    with transaction.atomic():
        Product.objects.filter(pk=product.pk).update(price=F("price") + 100)
        product.refresh_from_db()
        if product.price != old_price + 100:
            raise SystemExit("The transactional change was not visible inside atomic()")
        raise ValueError("Rollback check")
except ValueError as error:
    if str(error) != "Rollback check":
        raise
product.refresh_from_db()
if product.price != old_price:
    raise SystemExit("The transaction did not roll the price back")

print({"database": database_name, "user": database_user, "counts": counts, "completed_sales": str(sales), "top_products": rank, "rollback": "ok"})
