import { useState } from 'react';

type Todo = { text: string; done: boolean };
type DataMap = Record<string, Todo[]>;

export default function useCalendarTodos() {
  const today = new Date().toISOString().split('T')[0];

  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [data, setData] = useState<DataMap>({});

  const todos = data[selectedDate] || [];

  function addTodo(text: string) {
    setData((prev) => ({
      ...prev,
      [selectedDate]: [...todos, { text, done: false }],
    }));
  }

  function toggleTodo(index: number) {
    setData((prev) => ({
      ...prev,
      [selectedDate]: todos.map((t, i) =>
        i === index ? { ...t, done: !t.done } : t
      ),
    }));
  }

  return {
    selectedDate,
    setSelectedDate,
    todos,
    addTodo,
    toggleTodo,
  };
}