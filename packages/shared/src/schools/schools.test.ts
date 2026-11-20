import { describe, expect, it } from 'vitest';
import { alertTemplates, ALERT_TEMPLATES } from '../alerts/service';
import { uploadKey, keyBelongsToSchool } from '../uploads/service';
import { SchoolInput } from './schema';
import {
  channelsFor,
  DEFAULT_SCHOOL_ID,
  isActiveAlertFor,
  isGradeAllowed,
  publishChannels,
  sameSchool,
  subscribeChannels,
  suggestUsername,
} from './service';

const SRCC = '0b9d6c2e-3a41-4f7a-8e5d-6c1b2a3d4e5f';
const UUID = '11111111-2222-4333-8444-555555555555';

describe('isGradeAllowed', () => {
  const srcc = { grades: [7, 8, 9, 10, 11, 12] };
  const tagsci = { grades: [11, 12] };
  it('allows a grade in the school list', () => {
    expect(isGradeAllowed(srcc, 7)).toBe(true);
    expect(isGradeAllowed(tagsci, 12)).toBe(true);
  });
  it('refuses a grade outside the list', () => {
    expect(isGradeAllowed(tagsci, 7)).toBe(false);
  });
  it('refuses 0, 13 and non-integers', () => {
    expect(isGradeAllowed({ grades: [0, 13] }, 0)).toBe(false);
    expect(isGradeAllowed({ grades: [0, 13] }, 13)).toBe(false);
    expect(isGradeAllowed(srcc, 11.5)).toBe(false);
  });
});

describe('SchoolInput', () => {
  const name = 'Senator Renato "Compañero" Cayetano Memorial Science and Technology High School';
  const valid = { name, code: 'srcc', grades: [7, 8, 9, 10, 11, 12] };
  it('accepts the SRCC example with quotes and ñ, defaulting the area', () => {
    expect(SchoolInput.parse(valid).evacuationArea).toBe('school grounds');
  });
  it('accepts names up to 120 characters', () => {
    expect(SchoolInput.safeParse({ ...valid, name: 'ñ'.repeat(120) }).success).toBe(true);
    expect(SchoolInput.safeParse({ ...valid, name: 'a'.repeat(121) }).success).toBe(false);
  });
  it('checks the code format', () => {
    for (const code of ['s', 'SRCC', 'sr-cc', 'abcdefghijklm']) {
      expect(SchoolInput.safeParse({ ...valid, code }).success).toBe(false);
    }
    expect(SchoolInput.safeParse({ ...valid, code: 'tagsci2' }).success).toBe(true);
  });
  it('needs sorted, unique, non-empty grades from 1 to 12', () => {
    for (const grades of [[], [12, 11], [11, 11], [0], [13], [7.5]]) {
      expect(SchoolInput.safeParse({ ...valid, grades }).success).toBe(false);
    }
  });
  it('limits the evacuation area to 40 characters', () => {
    expect(SchoolInput.safeParse({ ...valid, evacuationArea: 'a'.repeat(40) }).success).toBe(true);
    expect(SchoolInput.safeParse({ ...valid, evacuationArea: 'a'.repeat(41) }).success).toBe(false);
    expect(SchoolInput.safeParse({ ...valid, evacuationArea: '  ' }).success).toBe(false);
  });
});

describe('suggestUsername', () => {
  it('starts with the school code, lowercase, ñ becomes n', () => {
    expect(suggestUsername('srcc', 'Niño', 'Dela Cruz')).toBe('srcc.nino.delacruz');
  });
  it('drops spaces and hyphens', () => {
    expect(suggestUsername('tagsci', 'Ana Marie', 'Santos-Lim')).toBe('tagsci.anamarie.santoslim');
  });
  it('stays within 40 characters and never ends with a dot', () => {
    const name = suggestUsername('srcc', 'Maria Fernanda Concepcion', 'Villanueva');
    expect(name.length).toBeLessThanOrEqual(40);
    expect(name.startsWith('srcc.')).toBe(true);
    expect(suggestUsername('srcc', 'Abcdefghijklmnopqrstuvwxyzabcdefghi', 'Lim')).not.toMatch(
      /\.$/,
    );
  });
  it('gives nothing for an empty name', () => {
    expect(suggestUsername('srcc', '', '')).toBe('');
  });
});

describe('realtime channels', () => {
  it('SRCC gets only its own school channels', () => {
    const names = channelsFor({ role: 'admin', classId: null, schoolId: SRCC });
    expect(names).toEqual([
      `school:${SRCC}:summary`,
      `school:${SRCC}:plan`,
      `school:${SRCC}:admin`,
    ]);
  });
  it('TagSci also gets the legacy names for older builds', () => {
    const names = channelsFor({ role: 'admin', classId: null, schoolId: DEFAULT_SCHOOL_ID });
    expect(names).toEqual(expect.arrayContaining(['school:summary', 'plan', 'admin']));
    expect(names).toContain(`school:${DEFAULT_SCHOOL_ID}:summary`);
  });
  it('apps subscribe to the new names only', () => {
    const names = subscribeChannels({ role: 'admin', classId: null, schoolId: DEFAULT_SCHOOL_ID });
    expect(names).not.toContain('school:summary');
  });
  it('keeps the teacher class channel unchanged and gives teachers no admin channel', () => {
    const names = channelsFor({ role: 'teacher', classId: 'c1', schoolId: SRCC });
    expect(names).toContain('class:c1');
    expect(names).not.toContain(`school:${SRCC}:admin`);
  });
  it('students hold no channels', () => {
    expect(channelsFor({ role: 'student', classId: 'c1', schoolId: DEFAULT_SCHOOL_ID })).toEqual(
      [],
    );
  });
  it('publishes to legacy names only for TagSci', () => {
    expect(publishChannels(SRCC, ['summary'])).toEqual([`school:${SRCC}:summary`]);
    expect(publishChannels(DEFAULT_SCHOOL_ID, ['summary'])).toContain('school:summary');
  });
});

describe('alert templates', () => {
  it('TagSci wording is identical to the text before schools', () => {
    expect(alertTemplates('school grounds')).toEqual({
      fire: [
        'Evacuate using the nearest stairs. Go to the school grounds.',
        'Fire reported. Leave the building calmly. Do not use the elevator.',
        'Stay away from the affected area and follow your adviser.',
      ],
      earthquake: [
        'Drop, cover and hold on. Wait for the shaking to stop.',
        'Shaking has stopped. Evacuate to the school grounds using the stairs.',
        'Aftershock possible. Stay at your assembly point.',
      ],
      medical: [
        'Medical emergency. Keep hallways clear for the clinic team.',
        'Stay in your room until told otherwise.',
        'First responders are on the way. Follow staff directions.',
      ],
      other: [
        'Emergency on campus. Follow your adviser’s instructions.',
        'Stay in your room and wait for further instructions.',
        'Evacuate to the school grounds using the nearest stairs.',
      ],
    });
    expect(ALERT_TEMPLATES).toEqual(alertTemplates('school grounds'));
  });
  it('names a custom area', () => {
    const templates = alertTemplates('covered court');
    expect(templates.fire[0]).toBe('Evacuate using the nearest stairs. Go to the covered court.');
    expect(templates.other[2]).toContain('covered court');
  });
});

describe('sameSchool', () => {
  it('allows a record from the same school', () => {
    expect(sameSchool(SRCC, SRCC)).toBe('allowed');
  });
  it('answers not found for another school, admins included', () => {
    // Admins reach every class in their school, so the guard never looks at the role.
    expect(sameSchool(DEFAULT_SCHOOL_ID, SRCC)).toBe('not_found');
    expect(sameSchool(null, SRCC)).toBe('not_found');
  });
});

describe('isActiveAlertFor', () => {
  it('an SRCC alert does not count as active for TagSci', () => {
    const alert = { schoolId: SRCC, state: 'active' };
    expect(isActiveAlertFor(alert, SRCC)).toBe(true);
    expect(isActiveAlertFor(alert, DEFAULT_SCHOOL_ID)).toBe(false);
  });
  it('an ended alert is not active', () => {
    expect(isActiveAlertFor({ schoolId: SRCC, state: 'ended' }, SRCC)).toBe(false);
    expect(isActiveAlertFor(null, SRCC)).toBe(false);
  });
});

describe('plan image keys', () => {
  it('TagSci keeps the old prefix; other schools get their own', () => {
    expect(uploadKey(UUID, 'png', DEFAULT_SCHOOL_ID)).toBe(`plan/${UUID}.png`);
    expect(uploadKey(UUID, 'jpg', SRCC)).toBe(`schools/${SRCC}/plan/${UUID}.jpg`);
  });
  it('signs only a school’s own keys; legacy keys belong to TagSci', () => {
    expect(keyBelongsToSchool(`plan/${UUID}.png`, DEFAULT_SCHOOL_ID)).toBe(true);
    expect(keyBelongsToSchool(`plan/${UUID}.png`, SRCC)).toBe(false);
    expect(keyBelongsToSchool(`schools/${SRCC}/plan/${UUID}.png`, SRCC)).toBe(true);
    expect(keyBelongsToSchool(`schools/${SRCC}/plan/${UUID}.png`, DEFAULT_SCHOOL_ID)).toBe(false);
    expect(keyBelongsToSchool(`schools/${SRCC}/../${UUID}.png`, SRCC)).toBe(false);
  });
});
