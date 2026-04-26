import React, { useState } from "react";
import { View, Pressable, Text, StyleSheet } from "react-native";
import DraggableNode from "../components/DraggableNode";
 

type NodeType = "todo" | "calendar" | "pharmacy";

type Node = {
  id: number;
  type: NodeType;
};

export default function Workspace() {
  const [nodes, setNodes] = useState<Node[]>([]);

  const addNode = (type: NodeType) => {
    setNodes((p) => [...p, { id: Date.now(), type }]);
  };

  return (
    <View style={styles.container}>
      {nodes.map((n) => (
        <DraggableNode key={n.id} type={n.type} />
      ))}

      {/* bottom dock */}
      <View style={styles.dock}>
        <Pressable onPress={() => addNode("todo")} style={styles.btn}>
          <Text style={styles.txt}>Todo</Text>
        </Pressable>

        <Pressable onPress={() => addNode("calendar")} style={styles.btn}>
          <Text style={styles.txt}>Calendar</Text>
        </Pressable>

        <Pressable onPress={() => addNode("pharmacy")} style={styles.btn}>
          <Text style={styles.txt}>Pharmacy</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0b0f1a" },

  dock: {
    position: "absolute",
    bottom: 30,
    alignSelf: "center",
    flexDirection: "row",
    gap: 10,
    backgroundColor: "#111827",
    padding: 10,
    borderRadius: 16,
  },

  btn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: "#2563eb",
    borderRadius: 10,
  },

  txt: { color: "white", fontWeight: "600" },
});