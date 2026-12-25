
# # name = input("Введите ваше имя: ")
# # age = int(input("Введите ваш возраст: "))

# # print(f"Привет, {name}! Через год тебе будет {age + 1} лет.")


# # number = int(input("Введите целое число: "))

# # if number > 0:
# #     sign = "Положительное"
# # elif number < 0:
# #     sign = "Отрицательное"
# # else:
# #     sign = "Ноль"

# # if number % 2 == 0:
# #     parity = "чётное"
# # else:
# #     parity = "нечётное"

# # print(f"{sign}, {parity}.")


# prices = [1200, 3500, 800, 2100, 5000, 1700]

# print("Первые три цены:", prices[:3])

# print("Последние две цены:", prices[-2:])

# print("Обратный порядок:", prices[::-1])

# print("Минимальная цена:", min(prices))
# print("Максимальная цена:", max(prices))
# print("Количество элементов:", len(prices))



# students = [
#     {"name": "Анна", "grade": 5},
#     {"name": "Иван", "grade": 4},
#     {"name": "Олег", "grade": 3}
# ]

# students.append({"name": "Мария", "grade": 5})

# print("\nСтуденты:")

# for student in students:
#     print(student["name"], "-", student["grade"])

# students[2]["grade"] = 4

# print("\nПосле изменения оценки:")
# for student in students:
#     print(student["name"], "-", student["grade"])


# note = input("\nВведите вашу заметку: ")

# with open("notes.txt", "a", encoding="utf-8") as file:
#     file.write(note + "\n")

# with open("notes.txt", "r", encoding="utf-8") as file:
#     content = file.read()

# print("\nСодержимое notes.txt:")
# print(content)



# import json

# books = [
#     {"title": "Гарри Поттер", "year": 1997},
#     {"title": "Маленький принц", "year": 1943}
# ]

# with open("books.json", "w", encoding="utf-8") as file:
#     json.dump(books, file, ensure_ascii=False, indent=4)

# with open("books.json", "r", encoding="utf-8") as file:
#     loaded_books = json.load(file)

# print("\nКниги:")

# for book in loaded_books:
#     print(book["title"], "-", book["year"])




# class Film:
#     def __init__(self, title, rating):
#         self.title = title
#         self.__rating = rating

#     def show_info(self):
#         print("Название:", self.title)
#         print("Рейтинг:", self.__rating)

#     def get_rating(self):
#         return self.__rating

#     def set_rating(self, new_rating):
#         if 0 <= new_rating <= 10:
#             self.__rating = new_rating
#             print("Рейтинг изменён.")
#         else:
#             print("Ошибка: рейтинг должен быть от 0 до 10.")


# film = Film("Интерстеллар", 9)

# print("\nИнформация о фильме:")
# film.show_info()

# print("Текущий рейтинг:", film.get_rating())

# film.set_rating(10)

# print("Информация после изменения:")
# film.show_info()

# film.set_rating(15)

import json
import os

class User:
    """Базовый класс пользователя."""
    def __init__(self, username, password, balance=0.0):
        self._username = username          # Инкапсуляция: защищенный атрибут
        self.__password = password        # Инкапсуляция: приватный атрибут
        self._balance = max(0.0, float(balance))

    @property
    def username(self):
        return self._username

    @property
    def balance(self):
        return self._balance

    def check_password(self, password):
        """Проверка пароля."""
        return self.__password == password

    def deposit(self, amount):
        """Пополнение баланса."""
        if amount > 0:
            self._balance += amount
            return True
        return False

    def withdraw(self, amount):
        """Списание баланса."""
        if 0 < amount <= self._balance:
            self._balance -= amount
            return True
        return False

    def get_role(self):
        return "Пользователь"

    def show_profile(self):
        """Полиморфный метод вывода профиля."""
        print(f"\n--- Профиль [{self.get_role()}] ---")
        print(f"Логин: {self._username}")
        print(f"Баланс: {self._balance:.2f} ₸")

    def to_dict(self):
        """Сериализация для сохранения в JSON."""
        return {
            "role": self.get_role(),
            "username": self._username,
            "password": self.__password,
            "balance": self._balance
        }


class Client(User):
    """Дочерний класс Клиент."""
    def __init__(self, username, password, balance=0.0, bonus_points=0):
        super().__init__(username, password, balance)
        self._bonus_points = bonus_points

    @property
    def bonus_points(self):
        return self._bonus_points

    def add_bonuses(self, amount):
        self._bonus_points += int(amount)

    def get_role(self):
        return "Клиент"

    def show_profile(self):
        """Переопределение метода (Полиморфизм)."""
        super().show_profile()
        print(f"Бонусные баллы: {self._bonus_points}")

    def to_dict(self):
        data = super().to_dict()
        data["bonus_points"] = self._bonus_points
        return data


class Admin(User):
    """Дочерний класс Администратор."""
    def __init__(self, username, password, balance=0.0, admin_code="ADM123"):
        super().__init__(username, password, balance)
        self._admin_code = admin_code

    def get_role(self):
        return "Администратор"

    def show_profile(self):
        """Переопределение метода (Полиморфизм)."""
        super().show_profile()
        print(f"Код доступа: {self._admin_code}")

    def to_dict(self):
        data = super().to_dict()
        data["admin_code"] = self._admin_code
        return data



class Pizza:
    """Базовый класс Пиццы."""
    def __init__(self, name, price, description=""):
        self._name = name
        self._price = max(0.0, float(price))
        self._description = description

    @property
    def name(self):
        return self._name

    @property
    def price(self):
        return self._price

    def get_info(self):
        """Полиморфный метод описания."""
        return f"Пицца '{self._name}' — {self._price:.2f} ₸ ({self._description})"

    def calculate_price(self):
        """Расчет стоимости."""
        return self._price

    def to_dict(self):
        return {
            "type": "Standard",
            "name": self._name,
            "price": self._price,
            "description": self._description
        }


class PremiumPizza(Pizza):
    """Дочерний класс Премиум Пиццы с дополнительными ингредиентами."""
    def __init__(self, name, price, description="", extra_cheese=True):
        super().__init__(name, price, description)
        self._extra_cheese = extra_cheese

    def calculate_price(self):
        """Переопределение: премиум пицца включает стоимость доп. сыра (Полиморфизм)."""
        extra = 500.0 if self._extra_cheese else 0.0
        return self._price + extra

    def get_info(self):
        """Переопределение вывода информации."""
        cheese_str = " + Двойной сыр" if self._extra_cheese else ""
        return f"⭐ ПРЕМИУМ: '{self._name}'{cheese_str} — {self.calculate_price():.2f} ₸ ({self._description})"

    def to_dict(self):
        data = super().to_dict()
        data["type"] = "Premium"
        data["extra_cheese"] = self._extra_cheese
        return data


class PizzeriaManager:
    """Управление пользователями, меню, заказами и JSON."""
    DB_FILE = "pizzeria_data.json"

    def __init__(self):
        self.users = []
        self.menu = []
        self.orders_history = []
        self.current_user = None
        self.load_data()

    def load_data(self):
        """Загрузка данных из JSON."""
        if not os.path.exists(self.DB_FILE):
            self._create_default_data()
            return

        try:
            with open(self.DB_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)

                # Загрузка пользователей
                self.users = []
                for u in data.get("users", []):
                    role = u.get("role")
                    if role == "Клиент":
                        user_obj = Client(u["username"], u["password"], u.get("balance", 0.0), u.get("bonus_points", 0))
                    elif role == "Администратор":
                        user_obj = Admin(u["username"], u["password"], u.get("balance", 0.0), u.get("admin_code", "ADM123"))
                    else:
                        user_obj = User(u["username"], u["password"], u.get("balance", 0.0))
                    self.users.append(user_obj)

                # Загрузка меню
                self.menu = []
                for p in data.get("menu", []):
                    p_type = p.get("type")
                    if p_type == "Premium":
                        pizza_obj = PremiumPizza(p["name"], p["price"], p.get("description", ""), p.get("extra_cheese", True))
                    else:
                        pizza_obj = Pizza(p["name"], p["price"], p.get("description", ""))
                    self.menu.append(pizza_obj)

                # Загрузка истории заказов
                self.orders_history = data.get("orders_history", [])

        except (json.JSONDecodeError, KeyError, Exception) as e:
            print(f"⚠️ Ошибка чтения JSON файла: {e}. Создаются начальные данные.")
            self._create_default_data()

    def _create_default_data(self):
        """Создание начальных данных при первом запуске."""
        self.users = [
            Admin("admin", "admin123", balance=10000.0),
            Client("ivan", "1234", balance=5000.0, bonus_points=100)
        ]
        self.menu = [
            Pizza("Пепперони", 2500, "Острая колбаса пепперони, моцарелла"),
            Pizza("Маргарита", 2000, "Томаты, моцарелла, базилик"),
            PremiumPizza("Четыре Сыра Premium", 3200, "Дор блю, пармезан, чеддер, моцарелла", extra_cheese=True),
            PremiumPizza("Мясное Ассорти Deluxe", 3800, "Бекон, ветчина, пепперони, курица", extra_cheese=True)
        ]
        self.orders_history = []
        self.save_data()

    def save_data(self):
        """Сохранение данных в JSON."""
        data = {
            "users": [u.to_dict() for u in self.users],
            "menu": [p.to_dict() for p in self.menu],
            "orders_history": self.orders_history
        }
        with open(self.DB_FILE, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=4)

    def find_user(self, username):
        for u in self.users:
            if u.username.lower() == username.lower():
                return u
        return None

    def register(self):
        """Регистрация нового пользователя."""
        print("\n--- Регистрация ---")
        username = input("Введите логин: ").strip()

        if not username:
            print("❌ Ошибка: Логин не может быть пустым!")
            return

        if self.find_user(username):
            print("❌ Ошибка: Пользователь с таким логином уже существует!")
            return

        password = input("Введите пароль: ").strip()
        if not password:
            print("❌ Ошибка: Пароль не может быть пустым!")
            return

        print("Выберите роль:")
        print("1. Клиент")
        print("2. Администратор")
        role_choice = input("Ваш выбор (1/2): ").strip()

        if role_choice == "1":
            new_user = Client(username, password)
        elif role_choice == "2":
            code = input("Введите код администратора: ").strip()
            if code != "ADM123":
                print("❌ Неверный код администратора!")
                return
            new_user = Admin(username, password)
        else:
            print("❌ Некорректный выбор роли!")
            return

        self.users.append(new_user)
        self.save_data()
        print(f"✅ Пользователь '{username}' успешно зарегистрирован!")

    def login(self):
        """Авторизация пользователя."""
        print("\n--- Вход в систему ---")
        username = input("Введите логин: ").strip()
        password = input("Введите пароль: ").strip()

        user = self.find_user(username)
        if user and user.check_password(password):
            self.current_user = user
            print(f"✅ Добро пожаловать, {user.username} ({user.get_role()})!")
            return True
        else:
            print("❌ Ошибка: Неверный логин или пароль!")
            return False

    def show_menu(self):
        """Просмотр меню пицц."""
        print("\n--- МЕНЮ ПИЦЦЕРИИ ---")
        for idx, item in enumerate(self.menu, 1):
            print(f"{idx}. {item.get_info()}")

    def make_order(self):
        """Сделать заказ (Основное действие)."""
        self.show_menu()
        try:
            choice = int(input("\nВыберите номер пиццы для заказа (0 - Отмена): "))
            if choice == 0:
                return
            if not (1 <= choice <= len(self.menu)):
                print("❌ Некорректный номер пиццы!")
                return
        except ValueError:
            print("❌ Ошибка: Введите число!")
            return

        selected_pizza = self.menu[choice - 1]
        cost = selected_pizza.calculate_price()

        print(f"Вы выбрали: {selected_pizza.name} на сумму {cost:.2f} ₸")
        print(f"Ваш текущий баланс: {self.current_user.balance:.2f} ₸")

        confirm = input("Подтвердить заказ? (y/n): ").strip().lower()
        if confirm == 'y':
            if self.current_user.withdraw(cost):
                # Начисление бонусов клиенту
                if isinstance(self.current_user, Client):
                    bonuses = int(cost * 0.05)
                    self.current_user.add_bonuses(bonuses)
                    print(f"🎁 Начислено {bonuses} бонусных баллов!")

                order_info = {
                    "user": self.current_user.username,
                    "pizza": selected_pizza.name,
                    "cost": cost
                }
                self.orders_history.append(order_info)
                self.save_data()
                print("🎉 Заказ успешно оформлен! Пицца готовится.")
            else:
                print("❌ Недостаточно средств на балансе! Пополните баланс.")
        else:
            print("Заказ отменен.")

    def add_menu_item(self):
        """Добавление блюда (Только для Администратора)."""
        print("\n--- Добавление новой пиццы ---")
        name = input("Название пиццы: ").strip()
        description = input("Описание ингредиентов: ").strip()
        try:
            price = float(input("Цена (₸): "))
            if price <= 0:
                print("❌ Цена должна быть больше 0!")
                return
        except ValueError:
            print("❌ Ошибка ввода цены!")
            return

        is_premium = input("Это премиум пицца? (y/n): ").strip().lower() == 'y'
        if is_premium:
            new_pizza = PremiumPizza(name, price, description, extra_cheese=True)
        else:
            new_pizza = Pizza(name, price, description)

        self.menu.append(new_pizza)
        self.save_data()
        print(f"✅ Пицца '{name}' успешно добавлена в меню!")

    def deposit_balance(self):
        """Пополнение баланса."""
        try:
            amount = float(input("Введите сумму для пополнения (₸): "))
            if self.current_user.deposit(amount):
                self.save_data()
                print(f"✅ Баланс успешно пополнен! Текущий баланс: {self.current_user.balance:.2f} ₸")
            else:
                print("❌ Сумма пополнения должна быть больше 0!")
        except ValueError:
            print("❌ Ошибка ввода! Введите корректное число.")

    def show_order_history(self):
        """Просмотр истории заказов."""
        print("\n--- История заказов ---")
        user_orders = [o for o in self.orders_history if o["user"] == self.current_user.username]
        if isinstance(self.current_user, Admin):
            user_orders = self.orders_history

        if not user_orders:
            print("История заказов пуста.")
            return

        for idx, o in enumerate(user_orders, 1):
            print(f"{idx}. Пользователь: {o['user']} | Пицца: {o['pizza']} | Сумма: {o['cost']:.2f} ₸")


def main():
    manager = PizzeriaManager()

    while True:
        # Если никто не авторизован
        if manager.current_user is None:
            print("\n" + "="*40)
            print(" 🍕 СИСТЕМА ЗАКАЗОВ «ПИЦЦЕРИЯ / РЕСТОРАН» 🍕")
            print("="*40)
            print("1. Регистрация")
            print("2. Вход")
            print("3. Завершить программу (с сохранением)")

            choice = input("\nВыберите пункт меню (1-3): ").strip()

            if choice == "1":
                manager.register()
            elif choice == "2":
                manager.login()
            elif choice == "3":
                manager.save_data()
                print("\n👋 Данные сохранены. До свидания!")
                break
            else:
                print("❌ Некорректный пункт меню! Попробуйте снова.")

        else:
            user = manager.current_user
            print("\n" + "="*40)
            print(f" 🍕 МЕНЮ ПОЛЬЗОВАТЕЛЯ [{user.username}] ({user.get_role()})")
            print("="*40)

            if isinstance(user, Admin):
                print("1. Добавить новую пиццу в меню")
                print("2. Просмотреть все заказы / Пополнить баланс")
            else:
                print("1. Сделать заказ пиццы")
                print("2. Пополнить баланс / Посмотреть историю заказов")

            print("3. Показать информацию о профиле")
            print("4. Выйти из аккаунта")

            choice = input("\nВыберите пункт меню (1-4): ").strip()

            if choice == "1":
                if isinstance(user, Admin):
                    manager.add_menu_item()
                else:
                    manager.make_order()

            elif choice == "2":
                print("\n1. Пополнить баланс")
                print("2. Просмотреть историю заказов")
                sub_choice = input("Выберите действие (1/2): ").strip()
                if sub_choice == "1":
                    manager.deposit_balance()
                elif sub_choice == "2":
                    manager.show_order_history()
                else:
                    print("❌ Неверный выбор.")

            elif choice == "3":
                user.show_profile()

            elif choice == "4":
                print(f"👋 Вы вышли из аккаунта {user.username}.")
                manager.current_user = None

            else:
                print("❌ Некорректный пункт меню! Попробуйте снова.")

if __name__ == "__main__":
    main()