"use server"

import { revalidatePath } from "next/cache"
import { headers } from "next/headers"
import { z } from "zod"
import {
  beltCorrectionSchema,
  graduationDateSchema,
  graduationSchema,
  historySchema,
  type BeltCorrectionFormValues,
  type GraduationDateInput,
  type GraduationInput,
  type HistoryInput,
} from "@/lib/validations/graduation"
import { enrollmentSchema, type EnrollmentFormValues } from "@/lib/validations/enrollment"
import { studentDeleteSchema, studentEditSchema, type StudentDeleteInput, type StudentEditFormValues } from "@/lib/validations/student"
import {
  addStripe,
  confirmEnrollment,
  correctBelt,
  deleteStudent,
  moveGraduationDate,
  promote,
  registerEnrollment,
  replaceHistory,
  updateStudent,
} from "@/server/services/student.service"
import { requireSession } from "@/server/auth/session"
import { beltName } from "@/domain/belts"
import { runAction, type ActionResult } from "./result"

export async function addStripeAction(input: GraduationInput): Promise<ActionResult> {
  await requireSession()
  return runAction(graduationSchema, input, async ({ studentId, date }) => {
    const message = await addStripe(studentId, date)
    revalidatePath(`/alunos/${studentId}`)
    revalidatePath("/alunos")
    return { ok: true, message }
  })
}

export async function promoteAction(input: GraduationInput): Promise<ActionResult> {
  await requireSession()
  return runAction(graduationSchema, input, async ({ studentId, date }) => {
    const { name, belt } = await promote(studentId, date)
    revalidatePath(`/alunos/${studentId}`)
    revalidatePath("/alunos")
    return { ok: true, message: `${name} promovido à faixa ${beltName(belt)}. Oss!` }
  })
}

/** Público: ficha de matrícula enviada pelo próprio aluno */
export async function enrollAction(input: EnrollmentFormValues): Promise<ActionResult> {
  return runAction(enrollmentSchema, input, async (data) => {
    // IP e navegador ficam no registro do aceite do termo, como prova da manifestação
    const h = await headers()
    const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip")
    await registerEnrollment(data, { ip: ip ?? null, userAgent: h.get("user-agent") })
    revalidatePath("/alunos")
    return { ok: true }
  })
}

const studentIdSchema = z.object({ studentId: z.number().int().positive() })

export async function correctBeltAction(input: BeltCorrectionFormValues): Promise<ActionResult> {
  await requireSession()
  return runAction(beltCorrectionSchema, input, async ({ studentId, belt, stripes }) => {
    const message = await correctBelt(studentId, belt, stripes)
    revalidatePath(`/alunos/${studentId}`)
    revalidatePath("/alunos")
    return { ok: true, message }
  })
}

/** Histórico lançado do caderno do professor (faixa atual não muda) */
export async function replaceHistoryAction(input: HistoryInput): Promise<ActionResult> {
  await requireSession()
  return runAction(historySchema, input, async ({ studentId, startBelt, steps }) => {
    const message = await replaceHistory(studentId, startBelt, steps.map((s) => s.date))
    revalidatePath(`/alunos/${studentId}`)
    return { ok: true, message }
  })
}

export async function moveGraduationDateAction(input: GraduationDateInput): Promise<ActionResult> {
  await requireSession()
  return runAction(graduationDateSchema, input, async ({ graduationId, date }) => {
    const { studentId, message } = await moveGraduationDate(graduationId, date)
    revalidatePath(`/alunos/${studentId}`)
    return { ok: true, message }
  })
}

export async function confirmEnrollmentAction(input: { studentId: number }): Promise<ActionResult> {
  const session = await requireSession()
  return runAction(studentIdSchema, input, async ({ studentId }) => {
    const message = await confirmEnrollment(studentId, session.uid)
    revalidatePath(`/alunos/${studentId}`)
    revalidatePath("/alunos")
    return { ok: true, message }
  })
}

export async function updateStudentAction(input: StudentEditFormValues): Promise<ActionResult> {
  const session = await requireSession()
  return runAction(studentEditSchema, input, async (data) => {
    const message = await updateStudent(data, session.uid)
    revalidatePath(`/alunos/${data.id}`)
    revalidatePath("/alunos")
    return { ok: true, message }
  })
}

/** Exclusão definitiva do aluno e de tudo ligado a ele; o cliente volta para a lista ao receber ok */
export async function deleteStudentAction(input: StudentDeleteInput): Promise<ActionResult> {
  await requireSession()
  return runAction(studentDeleteSchema, input, async ({ studentId, confirmation }) => {
    const message = await deleteStudent(studentId, confirmation)
    revalidatePath("/alunos")
    revalidatePath("/mensalidades")
    revalidatePath("/financeiro")
    revalidatePath("/frequencia")
    return { ok: true, message }
  })
}
