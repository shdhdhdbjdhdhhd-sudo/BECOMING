import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MealDto, MealTemplateDto } from '@myday/types';
import {
  createFoodSchema,
  createMealSchema,
  createMealTemplateSchema,
  mealItemInputSchema,
} from '@myday/validators';
import { z } from 'zod';
import {
  AuthUser,
  CurrentUser,
  getDayBounds,
  JwtAuthGuard,
  ZodValidationPipe,
} from '../../common/common';
import { PrismaService } from '../../prisma/prisma.module';

@Injectable()
export class NutritionService {
  constructor(private readonly prisma: PrismaService) {}

  async searchFoods(userId: string, query?: string) {
    const q = query?.trim();
    const ownershipFilter = {
      OR: [{ userId: null }, { userId }],
    };

    return this.prisma.food.findMany({
      where: q
        ? {
            AND: [
              ownershipFilter,
              {
                OR: [
                  { name: { contains: q, mode: 'insensitive' } },
                  { nameAr: { contains: q, mode: 'insensitive' } },
                  { category: { contains: q, mode: 'insensitive' } },
                ],
              },
            ],
          }
        : ownershipFilter,
      orderBy: [{ isVerified: 'desc' }, { name: 'asc' }],
      take: 60,
    });
  }

  async createFood(userId: string, input: z.infer<typeof createFoodSchema>) {
    return this.prisma.food.create({
      data: {
        ...input,
        userId,
        isVerified: false,
      },
    });
  }

  async getDailyNutrition(userId: string, date?: string) {
    const { start, end, dayKey } = getDayBounds(date);
    const meals = await this.prisma.meal.findMany({
      where: {
        userId,
        mealDate: { gte: start, lt: end },
      },
      include: { items: true },
      orderBy: { mealDate: 'asc' },
    });

    const formatted: MealDto[] = meals.map((meal) => {
      const totals = this.sumItems(meal.items);
      return {
        id: meal.id,
        name: meal.name,
        mealDate: meal.mealDate.toISOString(),
        notes: meal.notes,
        totalCalories: Math.round(totals.calories),
        totalProtein: Number(totals.protein.toFixed(1)),
        totalCarbs: Number(totals.carbs.toFixed(1)),
        totalFat: Number(totals.fat.toFixed(1)),
        items: meal.items.map((item) => ({
          id: item.id,
          foodId: item.foodId,
          foodName: item.foodName,
          quantityGrams: item.quantityGrams,
          preparation: item.preparation,
          calories: Math.round(item.calories),
          protein: Number(item.protein.toFixed(1)),
          carbs: Number(item.carbs.toFixed(1)),
          fat: Number(item.fat.toFixed(1)),
        })),
      };
    });

    const dailyTotals = formatted.reduce(
      (acc, m) => ({
        calories: acc.calories + m.totalCalories,
        protein: acc.protein + m.totalProtein,
        carbs: acc.carbs + m.totalCarbs,
        fat: acc.fat + m.totalFat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );

    return {
      date: dayKey,
      totals: {
        calories: Math.round(dailyTotals.calories),
        protein: Number(dailyTotals.protein.toFixed(1)),
        carbs: Number(dailyTotals.carbs.toFixed(1)),
        fat: Number(dailyTotals.fat.toFixed(1)),
      },
      meals: formatted,
    };
  }

  async logMeal(userId: string, input: z.infer<typeof createMealSchema>) {
    const resolvedItems = await this.resolveMealItems(userId, input.items);

    return this.prisma.meal.create({
      data: {
        userId,
        name: input.name,
        mealDate: input.mealDate ? new Date(input.mealDate) : new Date(),
        notes: input.notes,
        items: { create: resolvedItems },
      },
      include: { items: true },
    });
  }

  async deleteMeal(userId: string, mealId: string) {
    const existing = await this.prisma.meal.findFirst({ where: { id: mealId, userId } });
    if (!existing) throw new NotFoundException('Meal not found');
    await this.prisma.meal.delete({ where: { id: mealId } });
    return { deleted: true, id: mealId };
  }

  async listTemplates(userId: string): Promise<MealTemplateDto[]> {
    const templates = await this.prisma.mealTemplate.findMany({
      where: { userId },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });

    return templates.map((tpl) => {
      const totals = this.sumItems(tpl.items);
      const divisor = tpl.isRecipe && tpl.servings > 1 ? tpl.servings : 1;
      return {
        id: tpl.id,
        name: tpl.name,
        isRecipe: tpl.isRecipe,
        servings: tpl.servings,
        totalCalories: Math.round(totals.calories / divisor),
        totalProtein: Number((totals.protein / divisor).toFixed(1)),
        totalCarbs: Number((totals.carbs / divisor).toFixed(1)),
        totalFat: Number((totals.fat / divisor).toFixed(1)),
        items: tpl.items.map((item) => ({
          id: item.id,
          foodId: item.foodId,
          foodName: item.foodName,
          quantityGrams: Number((item.quantityGrams / divisor).toFixed(1)),
          preparation: item.preparation,
          calories: Math.round(item.calories / divisor),
          protein: Number((item.protein / divisor).toFixed(1)),
          carbs: Number((item.carbs / divisor).toFixed(1)),
          fat: Number((item.fat / divisor).toFixed(1)),
        })),
      };
    });
  }

  async createTemplate(userId: string, input: z.infer<typeof createMealTemplateSchema>) {
    const resolvedItems = await this.resolveMealItems(userId, input.items);
    return this.prisma.mealTemplate.create({
      data: {
        userId,
        name: input.name,
        isRecipe: input.isRecipe,
        servings: input.servings,
        items: { create: resolvedItems },
      },
      include: { items: true },
    });
  }

  async logTemplateAsMeal(userId: string, templateId: string, date?: string) {
    const tpl = await this.prisma.mealTemplate.findFirst({
      where: { id: templateId, userId },
      include: { items: true },
    });
    if (!tpl) throw new NotFoundException('Meal template not found');

    const divisor = tpl.isRecipe && tpl.servings > 1 ? tpl.servings : 1;
    const mealDate = date ? new Date(`${date}T12:00:00.000Z`) : new Date();

    return this.prisma.meal.create({
      data: {
        userId,
        name: tpl.name,
        mealDate,
        notes: tpl.isRecipe ? `1/${tpl.servings} serving from recipe` : 'From saved meal template',
        items: {
          create: tpl.items.map((i) => ({
            foodId: i.foodId,
            foodName: i.foodName,
            quantityGrams: Number((i.quantityGrams / divisor).toFixed(1)),
            preparation: i.preparation,
            calories: Number((i.calories / divisor).toFixed(2)),
            protein: Number((i.protein / divisor).toFixed(2)),
            carbs: Number((i.carbs / divisor).toFixed(2)),
            fat: Number((i.fat / divisor).toFixed(2)),
          })),
        },
      },
      include: { items: true },
    });
  }

  async deleteTemplate(userId: string, templateId: string) {
    const existing = await this.prisma.mealTemplate.findFirst({ where: { id: templateId, userId } });
    if (!existing) throw new NotFoundException('Meal template not found');
    await this.prisma.mealTemplate.delete({ where: { id: templateId } });
    return { deleted: true, id: templateId };
  }

  private async resolveMealItems(
    userId: string,
    items: Array<z.infer<typeof mealItemInputSchema>>,
  ) {
    return Promise.all(
      items.map(async (item) => {
        if (item.foodId) {
          const food = await this.prisma.food.findFirst({
            where: {
              id: item.foodId,
              OR: [{ userId: null }, { userId }],
            },
          });
          if (!food) {
            throw new NotFoundException(`Food ${item.foodId} not found`);
          }
          const ratio = item.quantityGrams / (food.basisGrams || 100);
          return {
            foodId: food.id,
            foodName: food.nameAr ? `${food.name} (${food.nameAr})` : food.name,
            quantityGrams: item.quantityGrams,
            preparation: item.preparation,
            calories: Number((food.calories * ratio).toFixed(2)),
            protein: Number((food.protein * ratio).toFixed(2)),
            carbs: Number((food.carbs * ratio).toFixed(2)),
            fat: Number((food.fat * ratio).toFixed(2)),
          };
        }

        if (!item.customName || item.caloriesPer100g === undefined) {
          throw new BadRequestException(
            'Each meal item must specify foodId or customName with caloriesPer100g',
          );
        }
        const ratio = item.quantityGrams / 100;
        return {
          foodId: null,
          foodName: item.customName,
          quantityGrams: item.quantityGrams,
          preparation: item.preparation,
          calories: Number(((item.caloriesPer100g || 0) * ratio).toFixed(2)),
          protein: Number(((item.proteinPer100g || 0) * ratio).toFixed(2)),
          carbs: Number(((item.carbsPer100g || 0) * ratio).toFixed(2)),
          fat: Number(((item.fatPer100g || 0) * ratio).toFixed(2)),
        };
      }),
    );
  }

  private sumItems(
    items: Array<{ calories: number; protein: number; carbs: number; fat: number }>,
  ) {
    return items.reduce(
      (acc, item) => ({
        calories: acc.calories + item.calories,
        protein: acc.protein + item.protein,
        carbs: acc.carbs + item.carbs,
        fat: acc.fat + item.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );
  }
}

@ApiTags('nutrition')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class NutritionController {
  constructor(private readonly nutritionService: NutritionService) {}

  @Get('foods/search')
  searchFoods(@CurrentUser() user: AuthUser, @Query('q') q?: string) {
    return this.nutritionService.searchFoods(user.id, q);
  }

  @Post('foods')
  createFood(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createFoodSchema)) body: z.infer<typeof createFoodSchema>,
  ) {
    return this.nutritionService.createFood(user.id, body);
  }

  @Get('nutrition/daily')
  getDaily(@CurrentUser() user: AuthUser, @Query('date') date?: string) {
    return this.nutritionService.getDailyNutrition(user.id, date);
  }

  @Post('meals')
  logMeal(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createMealSchema)) body: z.infer<typeof createMealSchema>,
  ) {
    return this.nutritionService.logMeal(user.id, body);
  }

  @Delete('meals/:id')
  deleteMeal(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.nutritionService.deleteMeal(user.id, id);
  }

  @Get('meal-templates')
  listTemplates(@CurrentUser() user: AuthUser) {
    return this.nutritionService.listTemplates(user.id);
  }

  @Post('meal-templates')
  createTemplate(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createMealTemplateSchema))
    body: z.infer<typeof createMealTemplateSchema>,
  ) {
    return this.nutritionService.createTemplate(user.id, body);
  }

  @Post('meal-templates/:id/log')
  logTemplate(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('date') date?: string,
  ) {
    return this.nutritionService.logTemplateAsMeal(user.id, id, date);
  }

  @Delete('meal-templates/:id')
  deleteTemplate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.nutritionService.deleteTemplate(user.id, id);
  }
}

@Module({
  controllers: [NutritionController],
  providers: [NutritionService],
  exports: [NutritionService],
})
export class NutritionModule {}
