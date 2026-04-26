import { useState } from "react";

type Med = {
  id: string;
  name: string;
  time: string;
  taken: boolean;
};

export default function usePharmacy() {
  const today = new Date().toISOString().split("T")[0];

  const [selectedDate, setSelectedDate] = useState(today);

  const [data, setData] = useState<Record<string, Med[]>>({
    [today]: [
      { id: "1", name: "Vitamin D", time: "08:00", taken: false },
      { id: "2", name: "Ibuprofen", time: "14:00", taken: false },
    ],
  });

  const meds = data[selectedDate] || [];

  function toggle(id: string) {
    setData(prev => ({
      ...prev,
      [selectedDate]: prev[selectedDate].map(m =>
        m.id === id ? { ...m, taken: !m.taken } : m
      ),
    }));
  }

  return {
    selectedDate,
    setSelectedDate,
    meds,
    toggle,
  };
}