import React from 'react';
import { STRINGS } from '../../constants/strings';
import type { Exercise } from '../../types/models';
import { ModalSheet } from '../ui/ModalSheet';
import { ExerciseBrowserView } from './ExerciseBrowserView';

interface SingleExercisePickerModalProps {
  visible: boolean;
  title?: string;
  onClose: () => void;
  onPickExercise: (exercise: Exercise) => void;
}

export function SingleExercisePickerModal({
  visible,
  title = STRINGS.exerciseLibrary.swapTitle,
  onClose,
  onPickExercise,
}: SingleExercisePickerModalProps) {
  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title={title}
      subtitle="Replaces movement for today's workout without altering your saved routine"
      fullHeight
    >
      <ExerciseBrowserView
        mode="picker"
        selectedIds={new Set()}
        onToggleSelect={(ex) => {
          onPickExercise(ex);
          onClose();
        }}
        onExerciseCreated={(ex) => {
          onPickExercise(ex);
          onClose();
        }}
      />
    </ModalSheet>
  );
}
