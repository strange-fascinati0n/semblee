import type { FloorPlan } from '@semblee/shared';
import { View } from 'react-native';
import { FilterRow } from '@/components/filter-row';

type Props = {
  plan: FloorPlan;
  buildingId: string;
  levelId: string;
  onChange: (buildingId: string, levelId: string) => void;
};

export function LevelSwitcher({ plan, buildingId, levelId, onChange }: Props) {
  const building = plan.buildings.find((item) => item.id === buildingId) ?? plan.buildings[0];
  return (
    <View className="gap-2">
      <FilterRow
        options={plan.buildings.map((item) => ({ value: item.id, label: item.name }))}
        value={building?.id ?? ''}
        onChange={(id) => {
          const next = plan.buildings.find((item) => item.id === id);
          if (next) onChange(next.id, next.levels[0]!.id);
        }}
      />
      <FilterRow
        options={(building?.levels ?? []).map((item) => ({ value: item.id, label: item.name }))}
        value={levelId}
        onChange={(id) => onChange(building!.id, id)}
      />
    </View>
  );
}
