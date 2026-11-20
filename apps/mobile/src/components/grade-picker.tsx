import { FilterRow } from '@/components/filter-row';
import { Text } from '@/components/ui/text';

type Props = { grades: readonly number[]; value: string; onChange: (value: string) => void };

/** One chip per grade the school has, wrapping onto a second row; one grade shows as text. */
export function GradePicker({ grades, value, onChange }: Props) {
  if (grades.length === 1) return <Text>Grade {grades[0]}</Text>;
  return (
    <FilterRow
      wrap
      options={grades.map((grade) => ({ value: String(grade), label: `Grade ${grade}` }))}
      value={value}
      onChange={onChange}
    />
  );
}
