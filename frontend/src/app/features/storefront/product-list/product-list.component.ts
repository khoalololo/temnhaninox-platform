import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CatalogApiService } from '../../../core/services/catalog-api.service';
import { CartApiService } from '../../../core/services/cart-api.service';
import { AuthService } from '../../../core/services/auth.service';
import { Category, Product, ProductType } from '../../../core/models/catalog.models';
import { ProductCardComponent } from '../../../shared/components/product-card/product-card.component';
import { ButtonDirective } from '../../../shared/components/button/button.component';
import { PaginatorComponent } from '../../../shared/components/paginator/paginator.component';
import { ToastService } from '../../../shared/components/toast/toast.component';

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [CommonModule, FormsModule, ProductCardComponent, ButtonDirective, PaginatorComponent],
  template: `
    <div class="max-w-7xl mx-auto px-4 py-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-6 border-b border-border">
        <div>
          <h1 class="font-heading text-xl font-bold text-text-primary">Danh Mục Tem Nhãn & Vật Tư Xưởng</h1>
          <p class="text-xs text-text-secondary font-mono tabular-nums">
            Hiển thị {{ products().length }} / {{ totalElements() }} mã sản phẩm
          </p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <!-- Left Filter Sidebar -->
        <aside class="lg:col-span-3">
          <div class="industrial-card p-4 space-y-4 lg:sticky lg:top-20">
            <div>
              <label class="block text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1.5">
                Tìm theo từ khóa / SKU
              </label>
              <div class="flex items-stretch gap-1.5">
                <div class="relative flex-1">
                  <input
                    type="text"
                    [(ngModel)]="search"
                    (keyup.enter)="applyFilters()"
                    placeholder="VD: Inox 304, Laser..."
                    class="industrial-input h-9 w-full pl-2.5 pr-7 text-xs"
                  />
                  @if (search) {
                    <button
                      type="button"
                      (click)="search = ''; applyFilters()"
                      aria-label="Xóa từ khóa"
                      class="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-text-muted hover:text-text-primary"
                    >
                      <svg viewBox="0 0 24 24" class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path d="M18 6 6 18M6 6l12 12" />
                      </svg>
                    </button>
                  }
                </div>
                <button
                  type="button"
                  (click)="applyFilters()"
                  class="inline-flex h-9 shrink-0 items-center justify-center rounded-[6px] bg-surface-raised px-3.5 text-xs font-semibold text-text-primary transition-colors hover:bg-[#dce7dc] dark:hover:bg-surface"
                >
                  Lọc
                </button>
              </div>
            </div>

            <div class="border-t border-border pt-3.5">
              <div class="text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-2">
                Hình thức đặt hàng
              </div>
              <div class="space-y-1 text-xs text-text-primary">
                <label
                  class="flex items-center gap-2.5 rounded-[6px] px-2 py-1.5 cursor-pointer transition-colors hover:bg-surface-raised"
                  [class.bg-surface-raised]="selectedType === ''"
                  [class.font-semibold]="selectedType === ''"
                >
                  <input type="radio" name="ptype" [value]="''" [(ngModel)]="selectedType" (change)="applyFilters()" class="accent-accent" />
                  <span>Tất cả sản phẩm</span>
                </label>
                <label
                  class="flex items-center gap-2.5 rounded-[6px] px-2 py-1.5 cursor-pointer transition-colors hover:bg-surface-raised"
                  [class.bg-surface-raised]="selectedType === 'CUSTOM_TEMPLATE'"
                  [class.font-semibold]="selectedType === 'CUSTOM_TEMPLATE'"
                >
                  <input type="radio" name="ptype" value="CUSTOM_TEMPLATE" [(ngModel)]="selectedType" (change)="applyFilters()" class="accent-accent" />
                  <span>Gia công theo kích thước (3D)</span>
                </label>
                <label
                  class="flex items-center gap-2.5 rounded-[6px] px-2 py-1.5 cursor-pointer transition-colors hover:bg-surface-raised"
                  [class.bg-surface-raised]="selectedType === 'STANDARD_ITEM'"
                  [class.font-semibold]="selectedType === 'STANDARD_ITEM'"
                >
                  <input type="radio" name="ptype" value="STANDARD_ITEM" [(ngModel)]="selectedType" (change)="applyFilters()" class="accent-accent" />
                  <span>Hàng có sẵn giao ngay</span>
                </label>
              </div>
            </div>

            <div class="border-t border-border pt-3.5">
              <div class="text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-2">
                Danh mục vật liệu
              </div>
              <nav aria-label="Danh mục vật liệu" class="space-y-1 text-xs">
                <button
                  type="button"
                  (click)="selectCategory('')"
                  class="catalog-category-button catalog-category-all w-full"
                  [class.is-active]="selectedCategoryId === ''"
                >
                  <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <rect x="3" y="3" width="7" height="7" rx="1" />
                    <rect x="14" y="3" width="7" height="7" rx="1" />
                    <rect x="3" y="14" width="7" height="7" rx="1" />
                    <rect x="14" y="14" width="7" height="7" rx="1" />
                  </svg>
                  <span class="truncate">Tất cả danh mục</span>
                </button>

                @for (cat of categories(); track cat.id; let categoryIndex = $index) {
                  <div class="space-y-0.5">
                    <div class="catalog-category-row">
                      <button
                        type="button"
                        (click)="selectCategory(cat.id)"
                        class="catalog-category-button"
                        [class.is-active]="selectedCategoryId === cat.id"
                        [style.--category-hue]="categoryHue(categoryIndex)"
                      >
                        <span class="catalog-category-dot" aria-hidden="true"></span>
                        <span class="truncate">{{ cat.name }}</span>
                      </button>
                      @if (cat.children && cat.children.length > 0) {
                        <button
                          type="button"
                          (click)="toggleCategoryGroup(cat.id)"
                          [attr.aria-expanded]="!isCategoryCollapsed(cat.id)"
                          [attr.aria-label]="'Mở rộng hoặc thu gọn ' + cat.name"
                          class="catalog-category-toggle"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            class="h-3.5 w-3.5 transition-transform duration-150"
                            [class.-rotate-90]="isCategoryCollapsed(cat.id)"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            aria-hidden="true"
                          >
                            <path d="m6 9 6 6 6-6" />
                          </svg>
                        </button>
                      }
                    </div>

                    @if (cat.children && cat.children.length > 0 && !isCategoryCollapsed(cat.id)) {
                      <div class="catalog-category-tree">
                        @for (sub of cat.children; track sub.id) {
                          <button
                            type="button"
                            (click)="selectCategory(sub.id)"
                            class="catalog-category-button catalog-category-child"
                            [class.is-active]="selectedCategoryId === sub.id"
                            [style.--category-hue]="categoryHue(categoryIndex)"
                          >
                            <span class="catalog-category-dot" aria-hidden="true"></span>
                            <span class="truncate">{{ sub.name }}</span>
                          </button>
                        }
                      </div>
                    }
                  </div>
                }
              </nav>
            </div>

            @if (hasActiveFilters()) {
              <div class="border-t border-border pt-3">
                <button
                  type="button"
                  (click)="resetFilters()"
                  appButton
                  variant="secondary"
                  size="sm"
                  [fullWidth]="true"
                >
                  Đặt lại bộ lọc
                </button>
              </div>
            }
          </div>
        </aside>

        <!-- Product Grid -->
        <div class="lg:col-span-9">
          @if (loading()) {
            <div class="grid grid-cols-2 md:grid-cols-3 gap-4">
              @for (n of [1, 2, 3, 4, 5, 6]; track n) {
                <div class="bg-surface border border-border rounded-[10px] h-72 animate-pulse"></div>
              }
            </div>
          } @else if (loadError()) {
            <div class="industrial-card p-10 text-center space-y-3 border-danger/40">
              <div class="font-heading text-sm font-bold text-danger">Không thể tải danh sách sản phẩm</div>
              <p class="text-xs text-text-secondary">{{ loadError() }}</p>
              <button type="button" (click)="fetchProducts()" appButton variant="primary" size="sm">
                Thử lại
              </button>
            </div>
          } @else if (products().length === 0) {
            <div class="industrial-card p-10 text-center space-y-2">
              <div class="font-heading text-sm font-bold text-text-primary">Không tìm thấy sản phẩm phù hợp</div>
              <p class="text-xs text-text-secondary">Thử đổi từ khóa hoặc mở công cụ báo giá 3D để nhập kích thước tùy ý.</p>
            </div>
          } @else {
            <div class="grid grid-cols-2 md:grid-cols-3 gap-4">
              @for (product of products(); track product.id) {
                <app-product-card
                  class="block h-full"
                  [product]="product"
                  (addToCart)="handleAddToCart($event)"
                />
              }
            </div>

            <app-paginator
              [page]="page()"
              [totalPages]="totalPages()"
              (pageChange)="goToPage($event)"
            />
          }
        </div>
      </div>
    </div>
  `,
})
export class ProductListComponent implements OnInit {
  private readonly catalogApi = inject(CatalogApiService);
  private readonly cartApi = inject(CartApiService);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly categories = signal<Category[]>([]);
  readonly products = signal<Product[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly totalElements = signal(0);
  readonly collapsedCategories = signal<Set<string>>(new Set());
  private readonly toast = inject(ToastService);
  selectedCategoryId = '';
  selectedType: ProductType | '' = '';
  search = '';

  categoryHue(index: number): number {
    return (28 + index * 137.508) % 360;
  }

  toggleCategoryGroup(categoryId: string): void {
    this.collapsedCategories.update((set) => {
      const next = new Set(set);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  }

  isCategoryCollapsed(categoryId: string): boolean {
    return this.collapsedCategories().has(categoryId);
  }

  hasActiveFilters(): boolean {
    return !!(this.selectedCategoryId || this.selectedType || this.search.trim());
  }

  ngOnInit(): void {
    this.catalogApi.getCategories().subscribe({
      next: (res) => {
        if (res.success) this.categories.set(res.data || []);
      },
    });

    this.route.queryParamMap.subscribe((params) => {
      this.selectedCategoryId = params.get('categoryId') || '';
      this.selectedType = (params.get('productType') as ProductType) || '';
      this.search = params.get('search') || '';
      this.page.set(0);
      this.fetchProducts();
    });
  }

  fetchProducts(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.catalogApi
      .getProducts({
        categoryId: this.selectedCategoryId || undefined,
        productType: this.selectedType || undefined,
        search: this.search || undefined,
        page: this.page(),
        size: 12,
      })
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          if (res.success && res.data) {
            this.products.set(res.data.content || []);
            this.totalPages.set(res.data.totalPages || 0);
            this.totalElements.set(res.data.totalElements || 0);
          }
        },
        error: () => {
          this.loading.set(false);
          this.loadError.set('Không kết nối được tới máy chủ danh mục. Vui lòng thử lại.');
        },
      });
  }

  selectCategory(categoryId: string): void {
    this.selectedCategoryId = categoryId;
    this.applyFilters();
  }

  applyFilters(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        categoryId: this.selectedCategoryId || null,
        productType: this.selectedType || null,
        search: this.search.trim() || null,
      },
      queryParamsHandling: 'merge',
    });
  }

  resetFilters(): void {
    this.selectedCategoryId = '';
    this.selectedType = '';
    this.search = '';
    this.router.navigate(['/products']);
  }

  goToPage(nextPage: number): void {
    this.page.set(nextPage);
    this.fetchProducts();
  }

  handleAddToCart(product: Product): void {
    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }

    this.cartApi
      .addItem({
        itemType: 'STANDARD_ITEM',
        productId: product.id,
        quantity: 1,
      })
      .subscribe({
        next: (res) => {
          if (!res.success || !res.data) {
            this.toast.show(res.message || 'Không thể thêm sản phẩm vào giỏ hàng.', 'error', 'Không thể thêm sản phẩm');
            return;
          }
          this.toast.show(`"${product.name}" đã được thêm vào giỏ hàng của bạn.`, 'success', 'Đã thêm vào giỏ hàng', 'cart');
        },
        error: (err) => this.toast.show(
          err?.error?.message || 'Không thể thêm sản phẩm vào giỏ hàng. Vui lòng thử lại.',
          'error',
          'Không thể thêm sản phẩm'
        ),
      });
  }
}
