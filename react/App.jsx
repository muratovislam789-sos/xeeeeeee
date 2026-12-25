import { useReducer, useMemo } from "react"
import "./App.css"

function makeId() {
    const a = Date.now().toString(36)
    const b = Math.floor(Math.random() * 1e6)
        .toString(36)
        .padStart(4, "0")
    return a + "-" + b
}

const initialState = {
    items: [],
    form: {
        title: "",
        price: ""
    },
    errors: {},
    mode: "add",
    editId: null
}

function reducer(state, action) {
    switch (action.type) {
        case "SET_FIELD":
            return {
                ...state,
                form: { ...state.form, [action.field]: action.value }
            }

        case "ADD_ITEM":
            return {
                ...state,
                items: [...state.items, action.item],
                form: { title: "", price: "" },
                errors: {}
            }

        case "DELETE_ITEM":
            return {
                ...state,
                items: state.items.filter(i => i.id !== action.id)
            }

        case "START_EDIT":
            return {
                ...state,
                mode: "edit",
                editId: action.item.id,
                form: {
                    title: action.item.title,
                    price: action.item.price
                }
            }

        case "SAVE_ITEM":
            return {
                ...state,
                items: state.items.map(i =>
                    i.id === state.editId ? { ...i, ...action.data } : i
                ),
                form: { title: "", price: "" },
                mode: "add",
                editId: null
            }

        case "CANCEL_EDIT":
            return {
                ...state,
                mode: "add",
                editId: null,
                form: { title: "", price: "" }
            }

        case "SET_ERRORS":
            return {
                ...state,
                errors: action.errors
            }

        case "TOGGLE_ITEM":
            return {
                ...state,
                items: state.items.map(i =>
                    i.id === action.id ? { ...i, bought: !i.bought } : i
                )
            }

        default:
            return state
    }
}

export default function App() {
    const [state, dispatch] = useReducer(reducer, initialState)

    const totalPrice = useMemo(() => {
        return state.items.reduce((sum, i) => sum + Number(i.price), 0)
    }, [state.items])

    function handleSubmit(e) {
        e.preventDefault()

        const errors = {}

        if (!state.form.title.trim()) {
            errors.title = "Введите название"
        }

        if (!state.form.price) {
            errors.price = "Введите цену"
        }

        if (Object.keys(errors).length) {
            dispatch({ type: "SET_ERRORS", errors })
            return
        }

        if (state.mode === "add") {
            dispatch({
                type: "ADD_ITEM",
                item: {
                    id: makeId(),
                    title: state.form.title,
                    price: state.form.price,
                    bought: false
                }
            })
        } else {
            dispatch({
                type: "SAVE_ITEM",
                data: {
                    title: state.form.title,
                    price: state.form.price
                }
            })
        }
    }

    return (
        <div className="app">
            <h2>
                {state.mode === "add" ? "Добавить товар" : "Редактировать товар"}
            </h2>

            <form onSubmit={handleSubmit}>
                <div className="form-group">
                    <input
                        className="input"
                        placeholder="Название"
                        value={state.form.title}
                        onChange={e =>
                            dispatch({
                                type: "SET_FIELD",
                                field: "title",
                                value: e.target.value
                            })
                        }
                    />
                    {state.errors.title && (
                        <div className="error">{state.errors.title}</div>
                    )}
                </div>

                <div className="form-group">
                    <input
                        className="input"
                        type="number"
                        placeholder="Цена"
                        value={state.form.price}
                        onChange={e =>
                            dispatch({
                                type: "SET_FIELD",
                                field: "price",
                                value: e.target.value
                            })
                        }
                    />
                    {state.errors.price && (
                        <div className="error">{state.errors.price}</div>
                    )}
                </div>

                {state.mode === "add" && (
                    <button className="btn btn-primary" type="submit">
                        Добавить
                    </button>
                )}

                {state.mode === "edit" && (
                    <>
                        <button className="btn btn-primary" type="submit">
                            Сохранить
                        </button>
                        <button
                            className="btn"
                            type="button"
                            onClick={() => dispatch({ type: "CANCEL_EDIT" })}
                        >
                            Отмена
                        </button>
                    </>
                )}
            </form>

            <div style={{ marginTop: 30 }}>
                {state.items.length === 0 && <p>Список пуст</p>}

                {state.items.map(it => (
                    <div
                        key={it.id}
                        className={`item ${state.editId === it.id ? "editing" : ""
                            } ${it.bought ? "bought" : ""}`}
                    >
                        <div>{it.title}</div>
                        <div>{it.price} ₸</div>

                        <button
                            className="btn btn-primary"
                            onClick={() =>
                                dispatch({ type: "TOGGLE_ITEM", id: it.id })
                            }
                        >
                            {it.bought ? "Не куплено" : "Куплено"}
                        </button>

                        <button
                            className="btn btn-edit"
                            onClick={() =>
                                dispatch({ type: "START_EDIT", item: it })
                            }
                        >
                            Редактировать
                        </button>

                        <button
                            className="btn btn-danger"
                            onClick={() =>
                                dispatch({ type: "DELETE_ITEM", id: it.id })
                            }
                        >
                            Удалить
                        </button>
                    </div>
                ))}
            </div>

            <h3 className="total">Total: {totalPrice} ₸</h3>
        </div>
    )
}