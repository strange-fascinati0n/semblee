import { EmergencyContactInput } from '@semblee/shared';
import { Phone, User, Users } from 'lucide-react-native';
import { useRef, type ComponentRef, type Dispatch, type SetStateAction } from 'react';
import { TextInput } from 'react-native';
import { Field } from '@/components/field';

export type ContactForm = {
  contactName: string;
  contactPhone: string;
  relationship: string;
  medicalNotes: string;
};

export const EMPTY_CONTACT: ContactForm = {
  contactName: '',
  contactPhone: '',
  relationship: '',
  medicalNotes: '',
};

export const contactValid = (form: ContactForm) => EmergencyContactInput.safeParse(form).success;

/** The emergency contact form, shared by Profile and onboarding. Next moves field to field. */
export function ContactFields({
  form,
  setForm,
}: {
  form: ContactForm;
  setForm: Dispatch<SetStateAction<ContactForm>>;
}) {
  const phone = useRef<ComponentRef<typeof TextInput>>(null);
  const relationship = useRef<ComponentRef<typeof TextInput>>(null);
  const notes = useRef<ComponentRef<typeof TextInput>>(null);
  return (
    <>
      <Field
        label="Contact name"
        icon={User}
        value={form.contactName}
        autoComplete="name"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => phone.current?.focus()}
        onChangeText={(contactName) => setForm((old) => ({ ...old, contactName }))}
      />
      <Field
        ref={phone}
        label="Phone"
        icon={Phone}
        keyboardType="phone-pad"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => relationship.current?.focus()}
        value={form.contactPhone}
        onChangeText={(contactPhone) => setForm((old) => ({ ...old, contactPhone }))}
      />
      <Field
        ref={relationship}
        label="Relationship"
        icon={Users}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => notes.current?.focus()}
        value={form.relationship}
        onChangeText={(relationship) => setForm((old) => ({ ...old, relationship }))}
      />
      <Field
        ref={notes}
        label="Medical notes (optional)"
        multiline
        maxLength={500}
        className="min-h-24 py-3"
        textAlignVertical="top"
        value={form.medicalNotes}
        onChangeText={(medicalNotes) => setForm((old) => ({ ...old, medicalNotes }))}
      />
    </>
  );
}
