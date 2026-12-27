"use client";

import { useState } from "react";
import Image from "next/image";
import { UserRound } from "lucide-react";
import { SectionLabel } from "./LandingComponents";

type TeamMember = {
  id: string;
  name: string;
  role: string;
  image?: string;
  accent: string;
  shortBio: string;
  fullBio: string;
  focus: string[];
};

const TEAM: TeamMember[] = [
  {
    id: "cofounder-1",
    name: "Benjamin Gambo Yahaya",
    role: "Co-Founder",
    image: "/team/benjamin.jpeg",
    accent: "from-orange-500 to-amber-500",
    shortBio:
      "Leads engineering vision, hardware prototyping, and strategic partnerships at Axion Labs.",
    fullBio:
      "About Me: Oversees mechanical design standards, 3D printing workflows, and long-term technical direction to make hardware prototyping accessible.",
    focus: ["Mechanical Design", "Hardware Strategy", "Partnerships"],
  },
  {
    id: "cofounder-2",
    name: "Jehoshaphat Urom Ogbonnia",
    role: "Co-Founder",
    image: "/team/jehoshaphat.jpeg",
    accent: "from-slate-700 to-slate-900",
    shortBio:
      "Drives operations, electronics/PCB direction, and community growth across the platform.",
    fullBio:
      "About Me: Focuses on PCB and circuit design services, fulfillment operations, and building a thriving community of engineers and makers.",
    focus: ["PCB & Circuits", "Operations", "Community"],
  },
  {
    id: "product-manager",
    name: "Dora Dadah",
    role: "Product Manager",
    image: "/team/dora.jpg",
    accent: "from-emerald-500 to-teal-600",
    shortBio:
      "Shapes the product roadmap, user experience, and feature delivery from concept to launch.",
    fullBio:
      "About Me: Bridges user research, design, and engineering to ensure the store, modelling challenges, and community gallery solve real maker problems.",
    focus: ["Product Strategy", "User Research", "Roadmapping"],
  },
  {
    id: "software-developer",
    name: "Ahmed Sani Galadima",
    role: "Software Developer",
    image: "/team/ahmed.jpg",
    accent: "from-indigo-500 to-blue-600",
    shortBio:
      "Architects and builds the Axion Labs web platform, 3D viewers, payments, and cloud infrastructure.",
    fullBio:
      "About Me: Full-stack engineer responsible for the Next.js application, Three.js 3D inspection tools, Drizzle/Postgres backend, Cloudflare R2 media pipelines, and admin console.",
    focus: ["Next.js & TypeScript", "3D Web (Three.js)", "Backend & Cloud"],
  },
];

export default function TeamSection() {
  const [selected, setSelected] = useState<TeamMember | null>(null);

  return (
    <section id="about" className="mx-auto max-w-7xl px-6 py-24">
      <div className="max-w-2xl">
        <SectionLabel>About us</SectionLabel>
        <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Meet the team behind{" "}
          <span className="text-orange-500">Axion Engineering Labs</span>
        </h2>
        <div className="mt-5 space-y-4 leading-8 text-slate-600 dark:text-slate-400">
          <p>
            Axion Labs is a community for people who love designing, building,
            and bringing ideas to life through engineering and technology.
          </p>
          <p>
            From 3D CAD modelling and design challenges to collaborative
            projects and creative experimentation, we&apos;re creating a space
            where builders can learn, share their work, challenge themselves,
            and grow alongside others.
          </p>
          <p>
            Whether you&apos;re just getting started or already have experience,
            there&apos;s room for you to create, contribute, and keep improving.
          </p>
          <p className="font-semibold text-orange-500">
            Think. Design. Build. Share.
          </p>
        </div>
      </div>

      <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {TEAM.map((member) => (
          <article
            key={member.id}
            className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
          >
            <div
              role="img"
              aria-label={`${member.name} profile photo`}
              className={`relative grid h-20 w-20 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br ${member.accent} text-white shadow-sm`}
            >
              {member.image ? (
                <Image
                  src={member.image}
                  alt={member.name}
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              ) : (
                <UserRound size={34} strokeWidth={1.5} aria-hidden="true" />
              )}
            </div>

            <p className="mt-5 text-xs font-bold uppercase tracking-wider text-orange-500">
              {member.role}
            </p>
            <h3 className="mt-1 text-lg font-semibold tracking-tight">
              {member.name}
            </h3>
            <p className="mt-3 flex-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
              {member.shortBio}
            </p>
            <button
              type="button"
              onClick={() => setSelected(member)}
              className="mt-6 w-fit text-sm font-semibold text-orange-500 transition hover:text-orange-600"
            >
              More info →
            </button>
          </article>
        ))}
      </div>

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl sm:p-8 dark:bg-slate-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div
                  role="img"
                  aria-label={`${selected.name} profile photo`}
                  className={`relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br ${selected.accent} text-white`}
                >
                  {selected.image ? (
                    <Image
                      src={selected.image}
                      alt={selected.name}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  ) : (
                    <UserRound size={28} strokeWidth={1.5} aria-hidden="true" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-orange-500">
                    {selected.role}
                  </p>
                  <h3 id="member-modal-title" className="text-xl font-semibold">
                    {selected.name}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:border-slate-700 dark:hover:text-white"
              >
                Close
              </button>
            </div>

            <p className="mt-6 text-sm leading-7 text-slate-600 dark:text-slate-300">
              {selected.fullBio}
            </p>
            <div className="mt-6">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Focus areas
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {selected.focus.map((item) => (
                  <li
                    key={item}
                    className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
