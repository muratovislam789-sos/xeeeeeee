// Header + Main + Footer
function Layout() {
    const name = "Rashid";
    const year = new Date().getFullYear();
    const isOnline = true;

    return (
        <>
            <header>
                <h1>Мой первый React-проект</h1>
                <p>Имя: {name}</p>
                <p>Год: {year}</p>
                <p>{isOnline ? "В сети ✅" : "Не в сети ❌"}</p>
            </header>

            <main>
                <p>Основной контент страницы</p>
            </main>

            <footer>
                <p>© {year}</p>
            </footer>
        </>
    );
}

// UserCard (props)
function UserCard({ name, age, city, isStudent }) {
    return (
        <div className="card">
            <h3>{name}</h3>
            <p>Возраст: {age}</p>
            <p>Город: {city}</p>
            <p>{isStudent ? "Студент 🎓" : "Не студент"}</p>
        </div>
    );
}

// children
function Box({ children }) {
    return <div className="box">{children}</div>;
}

// ProductCard
function ProductCard({ title, price, inStock }) {
    return (
        <div className="card">
            <h3>{title}</h3>
            <p>Цена: {price} ₸</p>
            <p>{inStock ? "В наличии ✅" : "Нет ❌"}</p>
        </div>
    );
}

function App() {
    return (
        <>
            <Layout />

            <h2>Пользователи</h2>

            <UserCard name="Rashid" age={18} city="Almaty" isStudent={true} />
            <UserCard name="Alex" age={22} city="Astana" isStudent={false} />
            <UserCard name="Dana" age={19} city="Shymkent" isStudent={true} />

            <h2>Children</h2>

            <Box>
                <p>Это передано через children</p>
            </Box>

            <h2>Товары</h2>

            <ProductCard title="iPhone 15" price={500000} inStock={true} />
            <ProductCard title="AirPods" price={120000} inStock={true} />
            <ProductCard title="PS5" price={350000} inStock={false} />
        </>
    );
}

export default App;