import { Ability, AbilityBuilder } from '@casl/ability';
import { createPrismaAbility, Subjects } from '@casl/prisma';
import { Injectable } from '@nestjs/common';
import {
  Application,
  CandidateCertificate,
  CandidateEducation,
  CandidateExperience,
  CandidateProfile,
  CandidateSkill,
  Company,
  CvFile,
  Job,
  Role,
  User,
} from '../../../generated/prisma/client';
import { Action } from './action.enum';

export type AppSubjects =
  | Subjects<{
      User: User;
      Company: Company;
      Job: Job;
      Application: Application;
      CvFile: CvFile;
      CandidateProfile: CandidateProfile;
      CandidateSkill: CandidateSkill;
      CandidateExperience: CandidateExperience;
      CandidateEducation: CandidateEducation;
      CandidateCertificate: CandidateCertificate;
    }>
  | 'all';

export type AppAbility = Ability<[Action, AppSubjects]>;

export interface CaslUser {
  id: string;
  role: Role;
}

@Injectable()
export class CaslAbilityFactory {
  createForUser(user: CaslUser): AppAbility {
    const { can, build } = new AbilityBuilder<AppAbility>(createPrismaAbility);

    if (user.role === Role.ADMIN) {
      can(Action.Manage, 'all');
    } else if (user.role === Role.CANDIDATE) {
      can(Action.Read, 'CandidateProfile', { userId: user.id });
      can(Action.Update, 'CandidateProfile', { userId: user.id });
      can(Action.Manage, 'CvFile', { candidateId: user.id });
      can(Action.Manage, 'CandidateSkill', { candidateId: user.id });
      can(Action.Manage, 'CandidateExperience', { candidateId: user.id });
      can(Action.Manage, 'CandidateEducation', { candidateId: user.id });
      can(Action.Manage, 'CandidateCertificate', { candidateId: user.id });
      can(Action.Read, 'Job');
      can(Action.Create, 'Application', { candidateId: user.id });
      can(Action.Read, 'Application', { candidateId: user.id });
      can(Action.Update, 'Application', { candidateId: user.id });
    } else if (user.role === Role.RECRUITER) {
      can(Action.Read, 'Company', {
        recruiters: { some: { userId: user.id } },
      });
      can(Action.Update, 'Company', {
        recruiters: { some: { userId: user.id } },
      });
      can(Action.Manage, 'Job', {
        company: { is: { recruiters: { some: { userId: user.id } } } },
      });
      can(Action.Read, 'Application', {
        job: { is: { company: { is: { recruiters: { some: { userId: user.id } } } } } },
      });
      can(Action.Update, 'Application', {
        job: { is: { company: { is: { recruiters: { some: { userId: user.id } } } } } },
      });
    }

    return build();
  }
}
