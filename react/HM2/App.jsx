import { useState } from "react";

function App() {
    const [title, setTitle] = useState("");
    const [qty, setQty] = useState("");

    const [items, setItems] = useState([]);

    const [editId, setEditId] = useState(null);
    const [editTitle, setEditTitle] = useState("");
    const [editQty, setEditQty] = useState("");

    const [filter, setFilter] = useState("all");

    // Добавление
    const addItem = () => {
        if (title.trim() === "") return;

        const newItem = {
            id: Date.now(),
            title: title.trim(),
            qty: qty === "" ? 1 : Math.max(1, Number(qty)),
            bought: false,
        };

        setItems([...items, newItem]);
        setTitle("");
        setQty("");
    };

    // Удаление
    const deleteItem = (id) => {
        setItems(items.filter((item) => item.id !== id));
    };

    // Куплено toggle
    const toggleBought = (id) => {
        setItems(
            items.map((item) =>
                item.id === id ? { ...item, bought: !item.bought } : item
            )
        );
    };

    // Начать редактирование
    const startEdit = (item) => {
        setEditId(item.id);
        setEditTitle(item.title);
        setEditQty(item.qty);
    };

    // Сохранить
    const saveEdit = () => {
        if (editTitle.trim() === "") return;

        setItems(
            items.map((item) =>
                item.id === editId
                    ? {
                        ...item,
                        title: editTitle.trim(),
                        qty: Math.max(1, Number(editQty)),
                    }
                    : item
            )
        );

        setEditId(null);
    };

    // Фильтр
    const filteredItems = items.filter((item) => {
        if (filter === "bought") return item.bought;
        if (filter === "active") return !item.bought;
        return true;
    });

    // Счётчики
    const total = items.length;
    const boughtCount = items.filter((i) => i.bought).length;
    const left = total - boughtCount;

    return (
        <div className="shopping">
            <h2>Shopping List</h2>

            <div className="shopping-top">
                <span>Всего: {total}</span>
                <span>Куплено: {boughtCount}</span>
                <span>Осталось: {left}</span>
            </div>

            <div className="shopping-inputs">
                <input
                    className="title"
                    placeholder="Название"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                />

                <input
                    className="qty"
                    type="number"
                    min="1"
                    placeholder="Qty"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                />

                <button onClick={addItem}>Добавить</button>
            </div>

            <div className="shopping-filters">
                <button
                    className={filter === "all" ? "active" : ""}
                    onClick={() => setFilter("all")}
                >
                    Все
                </button>

                <button
                    className={filter === "bought" ? "active" : ""}
                    onClick={() => setFilter("bought")}
                >
                    Куплено
                </button>

                <button
                    className={filter === "active" ? "active" : ""}
                    onClick={() => setFilter("active")}
                >
                    Не куплено
                </button>
            </div>

            <ul className="shopping-list">
                {filteredItems.map((item) => (
                    <li
                        key={item.id}
                        className={`shopping-item ${item.bought ? "done" : ""}`}
                    >
                        {editId === item.id ? (
                            <>
                                <div className="shopping-left">
                                    <input
                                        value={editTitle}
                                        onChange={(e) => setEditTitle(e.target.value)}
                                    />

                                    <input
                                        type="number"
                                        min="1"
                                        value={editQty}
                                        onChange={(e) => setEditQty(e.target.value)}
                                        style={{ width: "70px" }}
                                    />
                                </div>

                                <div className="shopping-actions">
                                    <button onClick={saveEdit}>💾</button>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="shopping-left">
                                    <input
                                        type="checkbox"
                                        checked={item.bought}
                                        onChange={() => toggleBought(item.id)}
                                    />

                                    <span className="shopping-title">
                                        {item.title}
                                        <span className="shopping-qty">
                                            ({item.qty})
                                        </span>
                                    </span>
                                </div>

                                <div className="shopping-actions">
                                    <button onClick={() => startEdit(item)}>✏</button>
                                    <button onClick={() => deleteItem(item.id)}>🗑</button>
                                </div>
                            </>
                        )}
                    </li>
                ))}
            </ul>
        </div>
    );
}

export default App;