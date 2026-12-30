import React, { useEffect, useState } from 'react';
import { STRINGS } from '../../constants/strings';
import type { Exercise } from '../../types/models';
import { Button } from '../ui/Button';
import { ModalSheet } from '../ui/ModalSheet';
import { ExerciseBrowserView } from './ExerciseBrowserView';

interface ExercisePickerModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirmSelection: (exercises: Exercise[]) => void;
}

export function ExercisePickerModal({
  visible,
  onClose,
  onConfirmSelection,
}: ExercisePickerModalProps) {
  const [selectedMap, setSelectedMap] = useState<Map<string, Exercise>>(new Map());

  useEffect(() => {
    if (visible) {
      setSelectedMap(new Map());
    }
  }, [visible]);

  const toggleExercise = (exercise: Exercise) => {
    setSelectedMap((prev) => {
      const next = new Map(prev);
      if (next.has(exercise.id)) {
        next.delete(exercise.id);
      } else {
        next.set(exercise.id, exercise);
      }
      return next;
    });
  };

  const handleCreated = (exercise: Exercise) => {
    setSelectedMap((prev) => {
      const next = new Map(prev);
      next.set(exercise.id, exercise);
      return next;
    });
  };

  const selectedIds = new Set(selectedMap.keys());
  const count = selectedMap.size;

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title={STRINGS.exerciseLibrary.pickTitle}
      fullHeight
      footer={
        count > 0 ? (
          <Button
            label={STRINGS.exerciseLibrary.addSelected(count)}
            onPress={() => {
              onConfirmSelection(Array.from(selectedMap.values()));
              onClose();
            }}
            fullWidth
            size="lg"
          />
        ) : undefined
      }
    >
      <ExerciseBrowserView
        mode="picker"
        selectedIds={selectedIds}
        onToggleSelect={toggleExercise}
        onExerciseCreated={handleCreated}
      />
    </ModalSheet>
  );
}
