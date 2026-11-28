import api from "@/lib/api";

export interface Categoria {
  id: number;
  nome: string;
  slug: string;
  descricao: string | null;
  total: number;
}

export interface Item {
  id: number;
  titulo: string;
  descricao: string | null;
  imagem_url: string | null;
  preco_texto: string | null;
  categoria: { id: number; nome: string; slug: string } | null;
  favorito: boolean;
  criado_em: string | null;
}

export interface Pagina<T> {
  data: T[];
  meta: { current_page: number; last_page: number; total: number; per_page: number };
}

export async function listarCategorias(): Promise<Categoria[]> {
  const { data } = await api.get("/catalogo/categorias");
  return data.data;
}

export async function listarItens(params: {
  categoria?: string;
  busca?: string;
  page?: number;
}): Promise<Pagina<Item>> {
  const limpo: Record<string, string | number> = { por_pagina: 12 };
  if (params.categoria) limpo.categoria = params.categoria;
  if (params.busca) limpo.busca = params.busca;
  if (params.page) limpo.page = params.page;
  const { data } = await api.get("/catalogo/itens", { params: limpo });
  return data;
}

export async function buscarItem(id: number): Promise<Item> {
  const { data } = await api.get(`/catalogo/itens/${id}`);
  return data.data;
}

export async function listarFavoritos(): Promise<Item[]> {
  const { data } = await api.get("/catalogo/favoritos");
  return data.data;
}

export async function alternarFavorito(id: number, favoritar: boolean): Promise<boolean> {
  const { data } = favoritar
    ? await api.post(`/catalogo/itens/${id}/favorito`)
    : await api.delete(`/catalogo/itens/${id}/favorito`);
  return Boolean(data.favorito);
}
