import React, { useState } from 'react';
import {
  TextInput,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import GlassCard from './GlassCard';

type Todo = { text: string; done: boolean };

type Props = {
  todos: Todo[];
  addTodo: (text: string) => void;
  toggleTodo: (index: number) => void;
};

export default function TodoList({ todos, addTodo, toggleTodo }: Props) {
  const [text, setText] = useState('');

  return (
    <GlassCard>
      <Text style={styles.title}>Tasks</Text>

      <TextInput
        placeholder="Add task…"
        placeholderTextColor="rgba(255,255,255,0.4)"
        value={text}
        onChangeText={setText}
        onSubmitEditing={() => {
          if (!text.trim()) return;
          addTodo(text);
          setText('');
        }}
        style={styles.input}
      />

      {todos.map((t, i) => (
        <TouchableOpacity key={i} onPress={() => toggleTodo(i)}>
          <Text style={[styles.todo, t.done && styles.done]}>{t.text}</Text>
        </TouchableOpacity>
      ))}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 20,
    color: '#fff',
    marginBottom: 10,
    fontWeight: '600',
  },
  input: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.4)',
    color: '#fff',
    marginBottom: 16,
    paddingVertical: 4,
  },
  todo: {
    color: '#fff',
    fontSize: 16,
    paddingVertical: 8,
  },
  done: {
    textDecorationLine: 'line-through',
    opacity: 0.5,
  },
});