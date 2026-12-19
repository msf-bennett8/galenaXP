import { createTeamSchema, updateTeamSchema, createTeamJoinRequestSchema, addTeamMemberSchema } from '@galena-xp/shared';

describe('team schemas', () => {
  it('createTeamSchema requires name + tag, optional description', () => {
    expect(createTeamSchema.safeParse({ name: 'Estate XI', tag: 'EX' }).success).toBe(true);
    expect(createTeamSchema.safeParse({ name: 'Estate XI', tag: 'EX', description: 'crew' }).success).toBe(true);
    expect(createTeamSchema.safeParse({ name: 'E' }).success).toBe(false);
    expect(createTeamSchema.safeParse({ name: 'Estate XI', tag: 'TOOLONG' }).success).toBe(false);
  });

  it('updateTeamSchema allows partial updates', () => {
    expect(updateTeamSchema.safeParse({}).success).toBe(true);
    expect(updateTeamSchema.safeParse({ name: 'New Name' }).success).toBe(true);
  });

  it('join request + add member shapes', () => {
    expect(createTeamJoinRequestSchema.safeParse({}).success).toBe(true);
    expect(createTeamJoinRequestSchema.safeParse({ message: 'let me in' }).success).toBe(true);
    expect(addTeamMemberSchema.safeParse({ playerId: '11111111-1111-4111-8111-111111111111' }).success).toBe(true);
    expect(addTeamMemberSchema.safeParse({ playerId: 'not-a-uuid' }).success).toBe(false);
  });
});
