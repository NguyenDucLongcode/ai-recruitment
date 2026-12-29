import { Ability, AbilityBuilder } from '@casl/ability';
import { createPrismaAbility, Subjects } from '@casl/prisma';
import { Injectable } from '@nestjs/common';
import {
  Application,
  CandidateCertificate,
  CandidateEducation,
  CandidateExperience,
  CandidateProfile,
  CandidateProject,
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
      CandidateProject: CandidateProject;
    }>
  | 'all';

export type AppAbility = Ability<[Action, AppSubjects]>;

export interface CaslUser {
  id: string;
  role: Role;
}

/**
 * Factory khởi tạo tập quyền CASL (AppAbility) dựa trên vai trò và điều kiện sở hữu (ownership) của người dùng.
 */
@Injectable()
export class CaslAbilityFactory {
  /** Xây dựng Ability tương ứng cho ADMIN, CANDIDATE hoặc RECRUITER. */
  createForUser(user: CaslUser): AppAbility {
    const { can, build } = new AbilityBuilder<AppAbility>(createPrismaAbility);

    if (user.role === Role.ADMIN) {
      // Admin có toàn quyền quản trị trên mọi tài nguyên
      can(Action.Manage, 'all');
    } else if (user.role === Role.CANDIDATE) {
      // Candidate chỉ đọc/cập nhật hồ sơ và quản lý kỹ năng, kinh nghiệm, học vấn, chứng chỉ, CV của chính mình
      can(Action.Read, 'CandidateProfile', { userId: user.id });
      can(Action.Update, 'CandidateProfile', { userId: user.id });
      can(Action.Manage, 'CvFile', { candidateId: user.id });
      can(Action.Manage, 'CandidateSkill', { candidateId: user.id });
      can(Action.Manage, 'CandidateExperience', { candidateId: user.id });
      can(Action.Manage, 'CandidateEducation', { candidateId: user.id });
      can(Action.Manage, 'CandidateCertificate', { candidateId: user.id });
      can(Action.Manage, 'CandidateProject', { candidateId: user.id });
      can(Action.Read, 'Job');
      // Candidate chỉ tạo/đọc/rút (update) đơn ứng tuyển của chính mình
      can(Action.Create, 'Application', { candidateId: user.id });
      can(Action.Read, 'Application', { candidateId: user.id });
      can(Action.Update, 'Application', { candidateId: user.id });
    } else if (user.role === Role.RECRUITER) {
      // Recruiter chỉ thao tác trên Company mà mình là thành viên (bảng recruiters)
      can(Action.Read, 'Company', {
        recruiters: { some: { userId: user.id } },
      });
      can(Action.Update, 'Company', {
        recruiters: { some: { userId: user.id } },
      });
      // Dùng toán tử { is: ... } của @casl/prisma cho quan hệ to-one để kiểm tra ownership Job và Application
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
