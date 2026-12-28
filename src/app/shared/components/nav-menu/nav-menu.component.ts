import { Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDividerModule } from '@angular/material/divider';
import { MatRippleModule } from '@angular/material/core';
import { SidenavService } from '@shared/services/sidenav.service';
import { AppBadgeComponent } from '@shared/ui';

import {
  HouseIcon,
  BellRingIcon,
  BookOpenTextIcon,
  LayersIcon,
  GavelIcon,
  FilePenIcon,
  ClipboardListIcon,
  FileUpIcon,
  SearchIcon,
  ArchiveIcon,
  FolderKanbanIcon,
  UserCogIcon,
  ChartBarIcon,
  SettingsIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
  ListCheckIcon,
  CirclePlusIcon,
  FilePlusIcon,
  CalendarDaysIcon,
  FolderCheckIcon,
  ChartPieIcon,
  ActivityIcon,
  BookMarkedIcon,
  BookCheckIcon,
  CircleCheckIcon,
} from 'ng-animated-icons';

export type NavBadgeColor = 'primary' | 'secondary' | 'tertiary' | 'success' | 'warning' | 'info' | 'error' | 'neutral';

export interface NavItem {
  path: string;
  icon: string;
  /** ng-animated-icons selector, e.g. "i-house" */
  animatedIcon?: string;
  label: string;
  badge?: string | number;
  badgeColor?: NavBadgeColor;
  children?: NavChildItem[];
}

export interface NavChildItem {
  path: string;
  label: string;
  icon?: string;
  animatedIcon?: string;
  badge?: string | number;
  badgeColor?: NavBadgeColor;
}

export interface NavSection {
  title?: string;
  /** Total del grupo (p. ej. documentos de Rector), junto al título. */
  badge?: string | number;
  items: NavItem[];
  collapsible?: boolean;
  expanded?: boolean;
}

@Component({
  selector: 'app-nav-menu',
  imports: [
    RouterLink,
    RouterLinkActive,
    MatListModule,
    MatIconModule,
    MatTooltipModule,
    MatDividerModule,
    MatRippleModule,
    AppBadgeComponent,
    HouseIcon,
    BellRingIcon,
    BookOpenTextIcon,
    LayersIcon,
    GavelIcon,
    FilePenIcon,
    ClipboardListIcon,
    FileUpIcon,
    SearchIcon,
    ArchiveIcon,
    FolderKanbanIcon,
    UserCogIcon,
    ChartBarIcon,
    SettingsIcon,
    ChevronDownIcon,
    ChevronRightIcon,
    ClockIcon,
    ListCheckIcon,
    CirclePlusIcon,
    FilePlusIcon,
    CalendarDaysIcon,
    FolderCheckIcon,
    ChartPieIcon,
    ActivityIcon,
    BookMarkedIcon,
    BookCheckIcon,
    CircleCheckIcon,
  ],
  templateUrl: './nav-menu.component.html',
  styleUrl: './nav-menu.component.css'
})
export class NavMenuComponent {
  public sidenavService = inject(SidenavService);
  private router = inject(Router);

  sections = input<NavSection[]>([]);

  private expandedItems = signal<Set<string>>(new Set());
  /** Grupos que el usuario abrió o cerró (por título); prevalece sobre `section.expanded`. */
  private sectionOverrides = signal<ReadonlyMap<string, boolean>>(new Map());

  isSectionExpanded(section: NavSection): boolean {
    const override = section.title ? this.sectionOverrides().get(section.title) : undefined;
    return override ?? section.expanded ?? false;
  }

  toggleSection(section: NavSection) {
    if (!section.collapsible || !section.title) return;
    const title = section.title;
    const next = !this.isSectionExpanded(section);
    this.sectionOverrides.update((current) => new Map(current).set(title, next));
  }

  isItemExpanded(path: string): boolean {
    return this.expandedItems().has(path);
  }

  /** Collapsed sidenav has no tree to expand, so a parent click navigates to its first child instead. */
  onParentClick(item: NavItem): void {
    if (this.sidenavService.isExpanded()) {
      this.toggleItem(item.path, true);
    } else if (item.children?.length) {
      this.router.navigateByUrl(item.children[0].path);
    }
  }

  /**
   * ng-animated-icons only animate on `mouseenter`/`focusin` over the icon's own host,
   * so hovering the rest of the link does nothing. Re-dispatch the hover to the icon
   * so the whole row triggers it (the icon itself has `pointer-events: none` in CSS
   * to avoid a second, conflicting enter/leave when the cursor crosses it).
   */
  forwardIconHover(event: Event, active: boolean): void {
    const row = event.currentTarget as HTMLElement | null;
    const icon = row?.querySelector<HTMLElement>('.nav-icon-wrap > *, .nav-child-icon-wrap > *');
    icon?.dispatchEvent(new Event(active ? 'mouseenter' : 'mouseleave'));
  }

  toggleItem(path: string, hasChildren: boolean): void {
    if (!hasChildren) return;
    this.expandedItems.update(set => {
      const next = new Set(set);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }
}
