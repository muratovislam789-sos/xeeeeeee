import React, { useReducer, useRef } from "react";

// Функция 1 — reducer
function reducer(state, action) {
    switch (action.type) {
        case "ADD_TASK":
            return [...state, action.payload]; // добавляем новую задачу
        default:
            return state;
    }
}

export default function TodoApp() {
    const [tasks, dispatch] = useReducer(reducer, []); // список задач
    const inputRef = useRef(null); // ссылка на input

    // Функция 2 — addTask
    const addTask = () => {
        const value = inputRef.current.value.trim();
        if (value !== "") {
            dispatch({ type: "ADD_TASK", payload: value });
            inputRef.current.value = ""; // очистка поля
        }
    };

    // Функция 3 — focusInput
    const focusInput = () => {
        inputRef.current.focus();
    };

    return (
        <div style={{ padding: "20px", fontFamily: "Arial" }}>
            <input ref={inputRef} type="text" placeholder="Введите задачу" />
            <button onClick={addTask}>Добавить</button>
            <button onClick={focusInput}>Фокус</button>

            <h3>Список задач:</h3>
            <ul>
                {tasks.map((task, index) => (
                    <li key={index}>{index + 1}. {task}</li>
                ))}
            </ul>
        </div>
    );
}
