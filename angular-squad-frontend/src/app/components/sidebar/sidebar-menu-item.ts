import { Component, forwardRef, input, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MenuItem } from '../../services/menu.service';

@Component({
  selector: 'app-sidebar-menu-item',
  imports: [RouterLink, RouterLinkActive, forwardRef(() => SidebarMenuItem)],
  templateUrl: './sidebar-menu-item.html',
  styleUrl: './sidebar-menu-item.css',
})
export class SidebarMenuItem {
  readonly menu = input.required<MenuItem>();
  protected readonly expanded = signal(false);

  protected toggle(): void {
    this.expanded.update((isExpanded) => !isExpanded);
  }

  protected iconFor(menuName: string): string {
    const name = menuName.toLowerCase();
    if (name.includes('dashboard')) return 'bi-speedometer2';
    if (name.includes('master data')) return 'bi-database';
    if (name.includes('barang')) return 'bi-box-seam';
    if (name.includes('user')) return 'bi-people';
    if (name.includes('setting')) return 'bi-gear';
    if (name.includes('detail')) return 'bi-card-list';
    if (name.includes('dropdown') || name.includes('checkbox')) return 'bi-ui-checks';
    return 'bi-circle';
  }
}
