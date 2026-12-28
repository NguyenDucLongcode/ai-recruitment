import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import { PrismaClient } from '../src/generated/prisma/client';
import {
  AiTargetType,
  ApplicationStatus,
  CompanyVerificationStatus,
  JobStatus,
  Role,
  UserStatus,
} from '../src/generated/prisma/enums';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

async function main() {
  const passwordHash = await bcrypt.hash('Password123!', 10);

  // 1. Admin
  const admin = await prisma.user.upsert({
    where: { email: 'admin@airecruit.com' },
    update: {},
    create: {
      email: 'admin@airecruit.com',
      passwordHash,
      role: Role.ADMIN,
      status: UserStatus.ACTIVE,
      emailVerified: true,
    },
  });

  // 2. Candidates
  const candSpecs = [
    {
      email: 'cand1@test.com',
      fullName: 'Nguyen Minh Anh',
      phone: '0901111111',
      title: 'Backend Developer',
      summary: '3+ years building REST APIs with NestJS, TypeScript, and PostgreSQL.',
      skills: [
        { name: 'TypeScript', level: 'Advanced' },
        { name: 'NestJS', level: 'Advanced' },
        { name: 'PostgreSQL', level: 'Intermediate' },
      ],
      company: 'FPT Software',
      position: 'Backend Engineer',
      school: 'HUST',
      degree: 'Bachelor',
      major: 'Computer Science',
      cert: 'AWS Certified Developer',
      cvName: 'cand1_cv.pdf',
    },
    {
      email: 'cand2@test.com',
      fullName: 'Tran Hoang Nam',
      phone: '0902222222',
      title: 'Frontend Developer',
      summary: 'Frontend engineer specializing in React, Next.js, and Tailwind CSS.',
      skills: [
        { name: 'React', level: 'Advanced' },
        { name: 'Next.js', level: 'Intermediate' },
        { name: 'Tailwind CSS', level: 'Advanced' },
      ],
      company: 'VNG Corporation',
      position: 'Frontend Developer',
      school: 'UIT',
      degree: 'Bachelor',
      major: 'Software Engineering',
      cert: 'Meta Front-End Developer',
      cvName: 'cand2_cv.pdf',
    },
    {
      email: 'cand3@test.com',
      fullName: 'Le Thu Ha',
      phone: '0903333333',
      title: 'Fullstack Engineer',
      summary: 'Fullstack developer experienced with Node.js, React, and Docker.',
      skills: [
        { name: 'Node.js', level: 'Intermediate' },
        { name: 'Docker', level: 'Intermediate' },
      ],
      company: 'Viettel Solutions',
      position: 'Software Engineer',
      school: 'PTIT',
      degree: 'Bachelor',
      major: 'Information Technology',
      cert: 'Docker Certified Associate',
      cvName: 'cand3_cv.pdf',
    },
  ];

  const candidates: Array<{ id: string; email: string; cvId: string }> = [];

  for (const spec of candSpecs) {
    const user = await prisma.user.upsert({
      where: { email: spec.email },
      update: {},
      create: {
        email: spec.email,
        passwordHash,
        role: Role.CANDIDATE,
        status: UserStatus.ACTIVE,
        emailVerified: true,
      },
    });

    await prisma.candidateProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        fullName: spec.fullName,
        phone: spec.phone,
        title: spec.title,
        summary: spec.summary,
      },
    });

    const skillCount = await prisma.candidateSkill.count({
      where: { candidateId: user.id },
    });
    if (skillCount === 0) {
      await prisma.candidateSkill.createMany({
        data: spec.skills.map((s) => ({
          candidateId: user.id,
          name: s.name,
          level: s.level,
        })),
      });
    }

    const expCount = await prisma.candidateExperience.count({
      where: { candidateId: user.id },
    });
    if (expCount === 0) {
      await prisma.candidateExperience.create({
        data: {
          candidateId: user.id,
          companyName: spec.company,
          position: spec.position,
          startDate: new Date('2022-01-01T00:00:00.000Z'),
          endDate: new Date('2025-01-01T00:00:00.000Z'),
          description: `Worked as ${spec.position} at ${spec.company}.`,
        },
      });
    }

    const eduCount = await prisma.candidateEducation.count({
      where: { candidateId: user.id },
    });
    if (eduCount === 0) {
      await prisma.candidateEducation.create({
        data: {
          candidateId: user.id,
          school: spec.school,
          degree: spec.degree,
          major: spec.major,
          startDate: new Date('2018-09-01T00:00:00.000Z'),
          endDate: new Date('2022-06-30T00:00:00.000Z'),
        },
      });
    }

    const certCount = await prisma.candidateCertificate.count({
      where: { candidateId: user.id },
    });
    if (certCount === 0) {
      await prisma.candidateCertificate.create({
        data: {
          candidateId: user.id,
          name: spec.cert,
          issuer: 'Certified Organization',
          issuedAt: new Date('2024-05-01T00:00:00.000Z'),
        },
      });
    }

    let cv = await prisma.cvFile.findFirst({
      where: { candidateId: user.id },
    });
    if (!cv) {
      cv = await prisma.cvFile.create({
        data: {
          candidateId: user.id,
          fileName: spec.cvName,
          filePath: `uploads/cv/${spec.cvName}`,
          isDefault: true,
        },
      });
    }

    candidates.push({ id: user.id, email: user.email, cvId: cv.id });
  }

  // 3. Recruiters & Companies
  const rec1 = await prisma.user.upsert({
    where: { email: 'rec1@test.com' },
    update: {},
    create: {
      email: 'rec1@test.com',
      passwordHash,
      role: Role.RECRUITER,
      status: UserStatus.ACTIVE,
      emailVerified: true,
    },
  });

  const rec2 = await prisma.user.upsert({
    where: { email: 'rec2@test.com' },
    update: {},
    create: {
      email: 'rec2@test.com',
      passwordHash,
      role: Role.RECRUITER,
      status: UserStatus.ACTIVE,
      emailVerified: true,
    },
  });

  let techCorp = await prisma.company.findFirst({
    where: { name: 'TechCorp' },
  });
  if (!techCorp) {
    techCorp = await prisma.company.create({
      data: {
        name: 'TechCorp',
        description: 'Leading AI and cloud software engineering company.',
        logoUrl: null,
        address: 'District 1, Ho Chi Minh City',
        contactEmail: 'hr@techcorp.com',
        verificationStatus: CompanyVerificationStatus.VERIFIED,
      },
    });
  }

  let startupX = await prisma.company.findFirst({
    where: { name: 'StartupX' },
  });
  if (!startupX) {
    startupX = await prisma.company.create({
      data: {
        name: 'StartupX',
        description: 'Early-stage fintech startup.',
        logoUrl: null,
        address: 'Cau Giay, Hanoi',
        contactEmail: 'talent@startupx.io',
        verificationStatus: CompanyVerificationStatus.PENDING,
      },
    });
  }

  await prisma.recruiter.upsert({
    where: { userId: rec1.id },
    update: {},
    create: {
      userId: rec1.id,
      companyId: techCorp.id,
    },
  });

  await prisma.recruiter.upsert({
    where: { userId: rec2.id },
    update: {},
    create: {
      userId: rec2.id,
      companyId: startupX.id,
    },
  });

  // 4. 6 Jobs for TechCorp
  const futureDeadline = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
  const pastDeadline = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);

  const existingJobsCount = await prisma.job.count({
    where: { companyId: techCorp.id },
  });

  if (existingJobsCount === 0) {
    const jobDefs = [
      {
        title: 'Backend Developer',
        description:
          'Design and build scalable backend APIs using NestJS, TypeScript, PostgreSQL, and Redis.',
        location: 'Ho Chi Minh City',
        salaryMin: 1500,
        salaryMax: 3000,
        experienceRequired: 2,
        employmentType: 'FULL_TIME',
        deadline: futureDeadline,
        status: JobStatus.APPROVED,
        skills: [
          { name: 'NestJS', isRequired: true },
          { name: 'TypeScript', isRequired: true },
          { name: 'PostgreSQL', isRequired: true },
        ],
      },
      {
        title: 'Frontend Developer',
        description:
          'Build responsive web applications with Next.js, React, TypeScript, and Tailwind CSS.',
        location: 'Ho Chi Minh City',
        salaryMin: 1200,
        salaryMax: 2500,
        experienceRequired: 2,
        employmentType: 'FULL_TIME',
        deadline: futureDeadline,
        status: JobStatus.APPROVED,
        skills: [
          { name: 'Next.js', isRequired: true },
          { name: 'React', isRequired: true },
          { name: 'Tailwind CSS', isRequired: false },
        ],
      },
      {
        title: 'DevOps Engineer',
        description: 'Manage Docker, Kubernetes, and CI/CD pipelines.',
        location: 'Hanoi',
        salaryMin: 1800,
        salaryMax: 3500,
        experienceRequired: 3,
        employmentType: 'FULL_TIME',
        deadline: futureDeadline,
        status: JobStatus.PENDING,
        skills: [
          { name: 'Docker', isRequired: true },
          { name: 'Kubernetes', isRequired: true },
        ],
      },
      {
        title: 'QA Automation Engineer',
        description: 'Write end-to-end automated test suites using Playwright.',
        location: 'Da Nang',
        salaryMin: 1000,
        salaryMax: 2000,
        experienceRequired: 1,
        employmentType: 'FULL_TIME',
        deadline: futureDeadline,
        status: JobStatus.DRAFT,
        skills: [
          { name: 'Playwright', isRequired: true },
          { name: 'TypeScript', isRequired: true },
        ],
      },
      {
        title: 'Mobile Developer',
        description: 'Develop cross-platform mobile apps with React Native.',
        location: 'Ho Chi Minh City',
        salaryMin: 1300,
        salaryMax: 2400,
        experienceRequired: 2,
        employmentType: 'FULL_TIME',
        deadline: futureDeadline,
        status: JobStatus.REJECTED,
        rejectReason: 'Job description needs clearer responsibilities.',
        skills: [
          { name: 'React Native', isRequired: true },
          { name: 'TypeScript', isRequired: true },
        ],
      },
      {
        title: 'Data Analyst',
        description: 'Analyze recruitment metrics and build SQL dashboards.',
        location: 'Hanoi',
        salaryMin: 1100,
        salaryMax: 2100,
        experienceRequired: 1,
        employmentType: 'FULL_TIME',
        deadline: pastDeadline,
        status: JobStatus.EXPIRED,
        skills: [
          { name: 'SQL', isRequired: true },
          { name: 'Python', isRequired: true },
        ],
      },
    ];

    for (const j of jobDefs) {
      await prisma.job.create({
        data: {
          companyId: techCorp.id,
          createdBy: rec1.id,
          title: j.title,
          description: j.description,
          location: j.location,
          salaryMin: j.salaryMin,
          salaryMax: j.salaryMax,
          experienceRequired: j.experienceRequired,
          employmentType: j.employmentType,
          deadline: j.deadline,
          status: j.status,
          rejectReason: j.rejectReason,
          skills: {
            create: j.skills,
          },
        },
      });
    }
  }

  const techCorpJobs = await prisma.job.findMany({
    where: { companyId: techCorp.id },
  });
  const backendJob = techCorpJobs.find((j) => j.title === 'Backend Developer')!;
  const frontendJob = techCorpJobs.find(
    (j) => j.title === 'Frontend Developer',
  )!;
  const expiredJob = techCorpJobs.find((j) => j.title === 'Data Analyst')!;

  // 5. 8 Applications with diverse statuses
  const existingAppsCount = await prisma.application.count();
  if (existingAppsCount === 0) {
    const appDefs = [
      {
        jobId: backendJob.id,
        candidateId: candidates[0].id,
        cvId: candidates[0].cvId,
        status: ApplicationStatus.SUBMITTED,
      },
      {
        jobId: frontendJob.id,
        candidateId: candidates[0].id,
        cvId: candidates[0].cvId,
        status: ApplicationStatus.REVIEWING,
      },
      {
        jobId: backendJob.id,
        candidateId: candidates[1].id,
        cvId: candidates[1].cvId,
        status: ApplicationStatus.SHORTLISTED,
      },
      {
        jobId: frontendJob.id,
        candidateId: candidates[1].id,
        cvId: candidates[1].cvId,
        status: ApplicationStatus.INTERVIEW,
      },
      {
        jobId: backendJob.id,
        candidateId: candidates[2].id,
        cvId: candidates[2].cvId,
        status: ApplicationStatus.OFFERED,
      },
      {
        jobId: frontendJob.id,
        candidateId: candidates[2].id,
        cvId: candidates[2].cvId,
        status: ApplicationStatus.WITHDRAWN,
      },
      {
        jobId: expiredJob.id,
        candidateId: candidates[0].id,
        cvId: candidates[0].cvId,
        status: ApplicationStatus.HIRED,
      },
      {
        jobId: expiredJob.id,
        candidateId: candidates[1].id,
        cvId: candidates[1].cvId,
        status: ApplicationStatus.REJECTED,
      },
    ];

    const createdApps: Array<{ id: string; status: ApplicationStatus }> = [];
    for (const def of appDefs) {
      const app = await prisma.application.create({
        data: {
          jobId: def.jobId,
          candidateId: def.candidateId,
          cvId: def.cvId,
          coverLetter: 'Excited to contribute to TechCorp engineering team.',
          status: def.status,
        },
      });

      await prisma.applicationStatusHistory.create({
        data: {
          applicationId: app.id,
          oldStatus: null,
          newStatus: def.status,
          changedBy:
            def.status === ApplicationStatus.SUBMITTED ||
            def.status === ApplicationStatus.WITHDRAWN
              ? def.candidateId
              : rec1.id,
        },
      });

      createdApps.push({ id: app.id, status: app.status });
    }

    // 6. 2 Internal Notes
    const noteTarget = createdApps[0];
    await prisma.internalNote.createMany({
      data: [
        {
          applicationId: noteTarget.id,
          recruiterId: rec1.id,
          content: 'Strong NestJS and PostgreSQL background.',
        },
        {
          applicationId: noteTarget.id,
          recruiterId: rec1.id,
          content: 'Schedule technical round with backend lead.',
        },
      ],
    });

    // 7. 1 Interview for INTERVIEW application
    const interviewApp = createdApps.find(
      (a) => a.status === ApplicationStatus.INTERVIEW,
    );
    if (interviewApp) {
      await prisma.interview.create({
        data: {
          applicationId: interviewApp.id,
          scheduledAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          location: 'Google Meet',
          note: 'Frontend architecture and Next.js technical interview.',
        },
      });
    }
  }

  // 8. 2 Notifications for cand1
  const cand1NotifCount = await prisma.notification.count({
    where: { userId: candidates[0].id },
  });
  if (cand1NotifCount === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: candidates[0].id,
          title: 'Hồ sơ đã được tiếp nhận',
          content: 'Đơn ứng tuyển Backend Developer của bạn đã được gửi tới TechCorp.',
        },
        {
          userId: candidates[0].id,
          title: 'Cập nhật trạng thái ứng tuyển',
          content: 'Hồ sơ Frontend Developer của bạn đang được xem xét (REVIEWING).',
        },
      ],
    });
  }

  // 9. 1 AI Analysis History sample
  const aiHistCount = await prisma.aiAnalysisHistory.count({
    where: { createdBy: candidates[0].id },
  });
  if (aiHistCount === 0) {
    await prisma.aiAnalysisHistory.create({
      data: {
        targetType: AiTargetType.CV,
        targetId: candidates[0].cvId,
        createdBy: candidates[0].id,
        resultJson: {
          type: 'analyze',
          skills: ['TypeScript', 'NestJS', 'PostgreSQL'],
          missingInfo: [],
          needManualCheck: [],
          explanation: 'Sample CV analysis record.',
        },
      },
    });
  }

  console.log('Seed completed');
  console.log('Sample accounts (password: Password123!):');
  console.log(`- ADMIN:     ${admin.email}`);
  console.log('- CANDIDATE: cand1@test.com, cand2@test.com, cand3@test.com');
  console.log('- RECRUITER: rec1@test.com (TechCorp), rec2@test.com (StartupX)');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
