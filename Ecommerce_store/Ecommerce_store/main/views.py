from django.shortcuts import render, get_object_or_404, redirect
from .models import Category, Product
from django.views.generic import TemplateView, ListView
from django.db.models import Q # ~ | &
from django.views.decorators.http import require_POST
from decimal import Decimal
from django.contrib.auth.forms import UserCreationForm
from django.core.paginator import Paginator
from django.contrib import messages


COMPARISON_SESSION_KEY = "comparison_products"


def get_comparison_ids(request):
    """Return valid product IDs from the comparison list in their saved order."""
    raw_ids = request.session.get(COMPARISON_SESSION_KEY, [])
    if not isinstance(raw_ids, list):
        raw_ids = []

    valid_ids = []
    for value in raw_ids:
        try:
            product_id = int(value)
        except (TypeError, ValueError):
            continue
        if product_id > 0 and product_id not in valid_ids:
            valid_ids.append(product_id)

    valid_ids = valid_ids[:2]
    if valid_ids != raw_ids:
        request.session[COMPARISON_SESSION_KEY] = valid_ids
    return valid_ids

class TestTemplateView(TemplateView):
    template_name = "main/test.html"


class ProductListView(ListView):
    model = Product
    template_name = "main/index.html"
    context_object_name = "products"
    extra_context = {"title": "Главная страница"}

    def get_queryset(self):
        self.category = self.request.GET.get("category", "all")
        self.searchText = self.request.GET.get("text", "").strip()
        products = Product.objects.filter(available=True)
        if (self.category != "all"):
            products = products.filter(category__slug=self.category)
        if (self.searchText != ""):
            products = products.filter(Q(name__icontains=self.searchText) | Q(description__icontains=self.searchText))
        self.sort = self.request.GET.get("sort", "")
        oredering = {
            "price_asc": "price",
            "price_desc": "-price",
        }
        selected_option = oredering.get(self.sort, "id")
        if selected_option != "id":
            products = products.order_by(selected_option, "id")
        else:
            products = products.order_by(selected_option)
        self.products_paginator = Paginator(products, 4)
        self.page_number = self.request.GET.get("page", "")
        self.page = self.products_paginator.get_page(self.page_number)
        return products

    def get_context_data(self, **kwargs):
        # numbers = list(range(1, 14))
        # print(numbers)
        # paginator = Paginator(numbers, 13)
        # print(paginator)
        # print(paginator.object_list)
        # print(paginator.count)
        # print(paginator.num_pages)

        # page = paginator.get_page(1)
        # print(page)
        # print(page.object_list)
        # print(page.number)
        # print(page.has_next())
        # print(page.has_previous())
        # print(page.has_other_pages())
        context = super().get_context_data(**kwargs)
        context["comparison_ids"] = get_comparison_ids(self.request)
        context["title"] = "Главная страница"
        context["categories"] = Category.objects.all()
        context["category_select"] = self.category
        context["search_text"] = self.searchText
        context["sort_selected"] = self.sort
        context["products_paginator"] = self.products_paginator
        context["page_number"] = self.page_number
        context["page"] = self.page
        print(self.products_paginator.object_list)
        print(self.products_paginator.get_page(1).object_list)

        params = self.request.GET.copy()
        params.pop("page", None)
        params = params.urlencode()
        context["params"] = params

        return context


@require_POST
def add_to_comparison(request, product_id):
    product = get_object_or_404(Product, pk=product_id, available=True)
    comparison_ids = get_comparison_ids(request)

    if product.id in comparison_ids:
        pass
    elif len(comparison_ids) >= 2:
        messages.warning(request, "Сначала уберите один товар из сравнения")
    else:
        comparison_ids.append(product.id)
        request.session[COMPARISON_SESSION_KEY] = comparison_ids

    return redirect("main")


def comparison_detail(request):
    comparison_ids = get_comparison_ids(request)
    products_by_id = Product.objects.filter(id__in=comparison_ids).select_related("category")
    products_by_id = {product.id: product for product in products_by_id}
    products = [products_by_id[product_id] for product_id in comparison_ids if product_id in products_by_id]
    if len(products) != len(comparison_ids):
        request.session[COMPARISON_SESSION_KEY] = [product.id for product in products]
    return render(request, "main/comparison.html", {"products": products})


@require_POST
def remove_from_comparison(request, product_id):
    comparison_ids = get_comparison_ids(request)
    request.session[COMPARISON_SESSION_KEY] = [item_id for item_id in comparison_ids if item_id != product_id]
    return redirect("comparison")
        

def product_detail(request, pk, slug):
    product = get_object_or_404(Product, pk=pk, slug=slug)
    context = {
        "product": product
    }
    return render(request, "main/product_detail.html", context)

@require_POST
def add_cart(request, product_id):
    cart = request.session.get("cart", {})
    product_id = str(product_id)

    if product_id in cart:
        cart[product_id] += 1
    else:
        cart[product_id] = 1
    
    request.session["cart"] = cart
    return redirect('cart_detail')

def detail_cart(request):
    cart = request.session.get("cart", {})

    products = Product.objects.filter(id__in=cart.keys())

    items = []
    total_price = Decimal("0.00")
    total_quantity = 0

    for product in products:
        quantity = cart[str(product.id)]
        item_total = product.price * quantity # Decimal

        items.append({
            "product": product,
            "quntity": quantity,
            "item_total": item_total
        })
        total_price += item_total
        total_quantity += quantity
    
    context = {
        "total_price": total_price,
        "total_quantity": total_quantity,
        "items": items
    }

    return render(request, 'main/cart_detail.html', context)


def register(request):
    if request.method == "POST":
        form = UserCreationForm(request.POST)
        if form.is_valid():
            form.save()
            return redirect('login')
    else:
        form = UserCreationForm()

    context = {
        "form": form
    }

    return render(request, "main/register.html", context)


def accounts_profile(request):
    return redirect('main')
