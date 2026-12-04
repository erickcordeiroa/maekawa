"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Controller, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { matchesStudentName, studentDeleteSchema, type StudentDeleteInput } from "@/lib/validations/student"
import { deleteStudentAction } from "@/server/actions/student.actions"

type Props = { studentId: number; shortName: string }

/** Exclusão definitiva do aluno: apaga também termo, graduações, mensalidades, entradas no Financeiro e presenças */
export function DeleteStudentCard({ studentId, shortName }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const form = useForm<StudentDeleteInput>({ resolver: zodResolver(studentDeleteSchema), defaultValues: { studentId, confirmation: "" } })
  const typed = useWatch({ control: form.control, name: "confirmation" })
  const confirmed = matchesStudentName(typed ?? "", shortName)

  function openDialog() {
    form.reset({ studentId, confirmation: "" })
    setOpen(true)
  }

  const onSubmit = form.handleSubmit((data) =>
    startTransition(async () => {
      const r = await deleteStudentAction(data)
      if (r.ok) {
        toast(r.message)
        setOpen(false)
        router.replace("/alunos")
      } else toast.error(r.error)
    })
  )

  return (
    <>
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-1.5">
          <CardTitle>Excluir aluno</CardTitle>
          <p className="m-0 text-sm text-ink-muted">
            Apaga {shortName} e tudo ligado a ele: termo aceito, histórico de graduações, mensalidades, pagamentos lançados no Financeiro e presenças. Não dá para desfazer. Se ele só parou de treinar, prefira desativar.
          </p>
        </div>
        <Button type="button" variant="red" onClick={openDialog}>Excluir aluno</Button>
      </Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[480px]">
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
            <DialogTitle className="font-display text-2xl font-semibold uppercase">Excluir {shortName}?</DialogTitle>
            <DialogDescription className="text-[15px] leading-normal text-ink-muted">
              Todos os dados de {shortName} saem do sistema, inclusive os pagamentos já lançados no Financeiro. Esta ação não pode ser desfeita.
            </DialogDescription>
            <Controller
              name="confirmation"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="deleteConfirmation">Digite “{shortName}” para confirmar</FieldLabel>
                  <Input id="deleteConfirmation" autoComplete="off" aria-invalid={fieldState.invalid} {...field} />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <div className="flex justify-end gap-2.5">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button type="submit" variant="red" disabled={pending || !confirmed}>{pending ? "Excluindo…" : "Excluir definitivamente"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
