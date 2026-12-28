import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavigationHistoryService } from '@core/services/navigation-history.service';
import { FincreceSplashIntroComponent } from './shared/ui/components/FincreceIntro-component';
FincreceSplashIntroComponent;
@Component({
    selector: 'app-root',
    imports: [RouterOutlet, FincreceSplashIntroComponent],
    templateUrl: './app.html',
    styleUrl: './app.scss',
})
export class App {
    protected readonly title = signal('dashboard-landi');
    /** Se crea aquí para registrar desde la primera navegación (ver botón "Volver"). */
    private readonly navigationHistory = inject(NavigationHistoryService);
}
