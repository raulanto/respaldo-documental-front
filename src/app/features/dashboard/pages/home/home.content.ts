/** Contenido editable del home. Cámbialo aquí o pásalo por [content]. */
export interface HomeValue {
  icon: string;
  title: string;
  text: string;
  color?: 'primary' | 'secondary' | 'tertiary' | 'success' | 'info' | 'warning';
}

export interface HomeContent {
  company: string;
  tagline: string;
  mission: string;
  vision: string;
  values: HomeValue[];
  /** Código Mermaid del organigrama (flowchart / graph). */
  orgChart: string;
}

export const DEFAULT_HOME_CONTENT: HomeContent = {
  company: 'FINCRECE',
  tagline: 'Soluciones financieras que impulsan el crecimiento de las personas y sus negocios.',
  mission:
    'Impulsar el crecimiento de las personas y empresas a través de soluciones flexibles de financiamiento, accesibles y a la medida, enfocadas en sectores poco atendidos por la banca tradicional. Trabajamos con integridad, cercanía y un compromiso firme con la inclusión y la sostenibilidad para mejorar la calidad de vida y fortalecer el desarrollo económico regional.',
  vision:
    'Ser la financiera líder en el sureste mexicano por su cercanía y compromiso social, siendo reconocida por transformar vidas y comunidades a través del acceso justo y responsable al crédito. Nos proyectamos como una institución financiera moderna, ágil y preparada para los desafíos del futuro y la transición hacia una economía sostenible.',
  values: [
    {
      icon: 'handshake',
      title: 'Honestidad',
      text: 'Actuamos con veracidad, transparencia y congruencia en todo momento.',
      color: 'primary',
    },
    {
      icon: 'favorite',
      title: 'Compromiso',
      text: 'Nos dedicamos con pasión y perseverancia a cumplir nuestra misión y a superar las expectativas.',
      color: 'tertiary',
    },
    {
      icon: 'bolt',
      title: 'Dinamismo',
      text: 'Somos ágiles, innovadores y nos adaptamos con flexibilidad.',
      color: 'warning',
    },
    {
      icon: 'groups',
      title: 'Respeto',
      text: 'Valoramos la dignidad, las ideas y la diversidad de cada persona.',
      color: 'info',
    },
    {
      icon: 'verified_user',
      title: 'Responsabilidad',
      text: 'Asumimos con seriedad nuestros compromisos con clientes, colaboradores, inversionistas y la sociedad.',
      color: 'success',
    },
    {
      icon: 'lightbulb',
      title: 'Lealtad',
      text: 'Cultivamos relaciones de confianza mutua y permanencia con todos nuestros grupos de interés.',
      color: 'secondary',
    },
    {
      icon: 'privacy_tip',
      title: 'Confidencialidad',
      text: 'Protegemos con el máximo rigor la información personal y financiera.',
      color: 'secondary',
    },
    {
      icon: 'recycling',
      title: 'Sostenibilidad',
      text: 'Actuamos con visión de largo plazo, integrando el equilibrio ambiental, social y económico en nuestro modelo de negocio.',
      color: 'secondary',
    },
  ],
  orgChart: `flowchart TD
  %% Estilos de nodos
  classDef darkBlue fill:#3B2F63,stroke:#333,stroke-width:2px,color:#fff;
  classDef lightBlue fill:#D9D8EC,stroke:#333,stroke-width:1px,color:#111;

  %% Jerarquía Superior
  AGA["ASAMBLEA GENERAL DE ACCIONISTAS"]:::darkBlue
  CA["CONSEJO DE ADMINISTRACIÓN"]:::lightBlue
  COM["COMITÉS"]:::darkBlue
  OC["Oficial de Cumplimiento"]:::lightBlue
  DG["Dirección General"]:::darkBlue

  AGA --> CA
  CA --> COM
  COM --> OC
  COM --> DG

  %% Nivel de Staff / Dirección General
  DJ["Despacho Jurídico"]:::lightBlue
  CI["Contraloría Interna"]:::lightBlue

  DG --> DJ
  DG --> CI

  %% Áreas Operativas / Departamentos principales
  Tes["Tesorería"]:::lightBlue
  Cont["Contabilidad"]:::lightBlue
  Cart["Cartera"]:::lightBlue
  Fond["Fondeo"]:::lightBlue
  Op["Operaciones"]:::lightBlue
  RM["Recursos Materiales"]:::lightBlue
  RH["Recursos Humanos"]:::lightBlue
  DS["Desarrollo de Software"]:::lightBlue
  TI["Soporte (TI)"]:::lightBlue

  DG --> Tes
  DG --> Cont
  DG --> Cart
  DG --> Fond
  DG --> Op
  DG --> RM
  DG --> RH
  DG --> DS
  DG --> TI

  %% Subdepartamentos dependientes de Operaciones
  Comercial["Comercial"]:::lightBlue
  Riesgos["Riesgos"]:::lightBlue
  Mesa["Mesa de Control"]:::lightBlue
  Juridico["Jurídico"]:::lightBlue
  Archivo["Archivo"]:::lightBlue

  Op --> Comercial
  Op --> Riesgos
  Op --> Mesa
  Op --> Juridico
  Op --> Archivo

  %% Subdivisiones de Comercial
  Salarial["Salarial"]:::lightBlue
  Empresarial["Empresarial"]:::lightBlue

  Comercial --> Salarial
  Comercial --> Empresarial
`,
};
