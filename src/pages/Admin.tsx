import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { errorText } from "@/services/apiclient";
import { adminApi } from "@/services/signflow";

const ROLE_LABEL: Record<string, string> = {
  author: "Автор",
  approver: "Согласующий",
  admin: "Администратор",
};

export default function Admin() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const users = useQuery({ queryKey: ["users"], queryFn: adminApi.users });
  const departments = useQuery({ queryKey: ["departments"], queryFn: adminApi.departments });
  const templates = useQuery({ queryKey: ["templates"], queryFn: adminApi.templates });

  const [form, setForm] = useState({
    email: "",
    full_name: "",
    position: "",
    role: "author",
    password: "",
    department_id: "",
  });
  const [departmentName, setDepartmentName] = useState("");

  const createUser = useMutation({
    mutationFn: () =>
      adminApi.createUser({
        email: form.email.trim().toLowerCase(),
        full_name: form.full_name.trim(),
        position: form.position.trim() || null,
        role: form.role,
        // Пароль необязателен: сотруднику, который только подписывает по
        // ссылке, учётная запись для входа не нужна.
        password: form.password.trim() || null,
        department_id: form.department_id ? Number(form.department_id) : null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setForm({ email: "", full_name: "", position: "", role: "author", password: "", department_id: "" });
      toast({ title: "Сотрудник добавлен" });
    },
    onError: (err) =>
      toast({ variant: "destructive", title: "Не удалось добавить", description: errorText(err) }),
  });

  const createDepartment = useMutation({
    mutationFn: () => adminApi.createDepartment({ name: departmentName.trim() }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["departments"] });
      setDepartmentName("");
      toast({ title: "Подразделение добавлено" });
    },
    onError: (err) =>
      toast({ variant: "destructive", title: "Не удалось добавить", description: errorText(err) }),
  });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Администрирование</h1>

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">Сотрудники</TabsTrigger>
          <TabsTrigger value="departments">Подразделения</TabsTrigger>
          <TabsTrigger value="templates">Шаблоны</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Новый сотрудник</CardTitle>
              <CardDescription>
                Пароль нужен только тем, кто входит в систему. Согласующему, который
                подписывает по ссылке, достаточно адреса почты.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Адрес почты</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Фамилия и инициалы</Label>
                <Input
                  value={form.full_name}
                  onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Должность</Label>
                <Input
                  value={form.position}
                  onChange={(e) => setForm((p) => ({ ...p, position: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Подразделение</Label>
                <Select
                  value={form.department_id}
                  onValueChange={(v) => setForm((p) => ({ ...p, department_id: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Не указано" />
                  </SelectTrigger>
                  <SelectContent>
                    {(departments.data ?? []).map((d) => (
                      <SelectItem key={d.id} value={String(d.id)}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Роль</Label>
                <Select value={form.role} onValueChange={(v) => setForm((p) => ({ ...p, role: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="author">Автор</SelectItem>
                    <SelectItem value="approver">Согласующий</SelectItem>
                    <SelectItem value="admin">Администратор</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Пароль (необязательно)</Label>
                <Input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                />
              </div>

              <div className="sm:col-span-2">
                <Button
                  onClick={() => createUser.mutate()}
                  disabled={
                    createUser.isPending || !form.email.trim() || !form.full_name.trim()
                  }
                >
                  Добавить
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Фамилия и инициалы</TableHead>
                    <TableHead>Должность</TableHead>
                    <TableHead>Почта</TableHead>
                    <TableHead>Роль</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(users.data ?? []).map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">{user.full_name}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {user.position || "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{user.email}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{ROLE_LABEL[user.role] ?? user.role}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="departments" className="mt-4 space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-end gap-3 pt-6">
              <div className="min-w-[240px] flex-1 space-y-1.5">
                <Label>Название подразделения</Label>
                <Input
                  value={departmentName}
                  onChange={(e) => setDepartmentName(e.target.value)}
                />
              </div>
              <Button
                onClick={() => createDepartment.mutate()}
                disabled={createDepartment.isPending || !departmentName.trim()}
              >
                Добавить
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Название</TableHead>
                    <TableHead>Руководитель</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(departments.data ?? []).map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="font-medium">{d.name}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {users.data?.find((u) => u.id === d.head_user_id)?.full_name || "не указан"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="templates" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Шаблон</TableHead>
                    <TableHead>Код</TableHead>
                    <TableHead>Полей</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(templates.data ?? []).map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium">{t.title}</TableCell>
                      <TableCell className="text-muted-foreground">{t.code}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {t.body_schema?.fields?.length ?? 0}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
