import { Injectable } from '@nestjs/common';
import { DashboardService } from '../dashboard/dashboard.module';
import { GoalsService } from '../goals/goals.module';
import { HealthService } from '../health/health.module';
import { HydrationService } from '../hydration/hydration.module';
import { NutritionService } from '../nutrition/nutrition.module';
import { ProductivityService } from '../productivity/productivity.module';
import { AiToolDeclaration, ExecutedToolResult } from './ai.types';

export const AI_TOOL_DECLARATIONS: AiToolDeclaration[] = [
  {
    name: 'get_daily_summary',
    description: 'Fetch today summary of calories, macros, water, steps, weight, tasks, and habits.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'search_food',
    description: 'Search the verified food database by English or Arabic food name.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Food search keyword (e.g. chicken, فراخ, rice, بيض)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'log_food',
    description: 'Log a meal item using a food query or foodId and gram quantity from the database.',
    parameters: {
      type: 'object',
      properties: {
        mealName: { type: 'string', description: 'Meal name such as Breakfast, Lunch, Dinner, Snack' },
        foodQuery: { type: 'string', description: 'Food name in English or Arabic to match in DB' },
        quantityGrams: { type: 'number', description: 'Portion weight in grams (e.g., 200)' },
      },
      required: ['foodQuery', 'quantityGrams'],
    },
  },
  {
    name: 'log_water',
    description: 'Log water intake in milliliters (ml).',
    parameters: {
      type: 'object',
      properties: {
        amountMl: { type: 'number', description: 'Water amount in ml (e.g. 250, 500, 1000)' },
      },
      required: ['amountMl'],
    },
  },
  {
    name: 'get_weight_history',
    description: 'Retrieve recent weight measurements and 7-day rolling average.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'get_activity_summary',
    description: 'Retrieve today and 7-day steps, active calories, and sleep minutes.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'create_task',
    description: 'Create a new personal to-do task for the user.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Task title' },
        category: { type: 'string', description: 'Category e.g. Nutrition, Activity, Personal' },
        priority: { type: 'number', description: '1 (High), 2 (Medium), 3 (Low)' },
      },
      required: ['title'],
    },
  },
  {
    name: 'complete_task',
    description: 'Mark a task as completed by matching its title or ID.',
    parameters: {
      type: 'object',
      properties: {
        taskIdOrQuery: { type: 'string', description: 'Task ID or partial title' },
      },
      required: ['taskIdOrQuery'],
    },
  },
  {
    name: 'create_goal',
    description: 'Create a measurable goal for the user.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Goal title' },
        startValue: { type: 'number', description: 'Starting numeric value' },
        currentValue: { type: 'number', description: 'Current numeric value' },
        targetValue: { type: 'number', description: 'Target numeric value' },
        unit: { type: 'string', description: 'Unit like kg, steps, L' },
      },
      required: ['title', 'targetValue'],
    },
  },
  {
    name: 'generate_weekly_report',
    description: 'Compile a 7-day report combining weight trend, weekly steps/sleep, nutrition today, and habits.',
    parameters: { type: 'object', properties: {} },
  },
];

@Injectable()
export class AiToolsExecutor {
  constructor(
    private readonly dashboard: DashboardService,
    private readonly nutrition: NutritionService,
    private readonly hydration: HydrationService,
    private readonly health: HealthService,
    private readonly productivity: ProductivityService,
    private readonly goals: GoalsService,
  ) {}

  async execute(userId: string, name: string, args: Record<string, unknown>): Promise<ExecutedToolResult> {
    try {
      switch (name) {
        case 'get_daily_summary': {
          const data = await this.dashboard.getTodaySummary(userId);
          return {
            name,
            ok: true,
            summary: `Calories ${data.nutrition.calories}/${data.targets.calories} kcal, Protein ${data.nutrition.proteinGrams}g, Water ${data.hydration.totalMl}/${data.hydration.targetMl} ml, Steps ${data.activity.steps}/${data.activity.stepsTarget}, Weight ${data.weight.latestKg} kg`,
            data,
          };
        }
        case 'search_food': {
          const query = String(args.query ?? '');
          const foods = await this.nutrition.searchFoods(userId, query);
          return {
            name,
            ok: true,
            summary: `Found ${foods.length} foods matching "${query}"`,
            data: foods.slice(0, 8),
          };
        }
        case 'log_food': {
          const foodQuery = String(args.foodQuery ?? '');
          const quantityGrams = Math.max(1, Number(args.quantityGrams ?? 100));
          const mealName = String(args.mealName ?? 'Logged Meal');
          const matches = await this.nutrition.searchFoods(userId, foodQuery);
          if (matches.length === 0) {
            return {
              name,
              ok: false,
              summary: `No matching food found for "${foodQuery}" in database`,
            };
          }
          const food = matches[0];
          const meal = await this.nutrition.logMeal(userId, {
            name: mealName,
            items: [{ foodId: food.id, quantityGrams, preparation: 'COOKED' }],
          });
          const item = meal.items[0];
          return {
            name,
            ok: true,
            summary: `Logged ${quantityGrams}g of ${item.foodName} (${Math.round(item.calories)} kcal, ${item.protein}g P)`,
            data: meal,
          };
        }
        case 'log_water': {
          const amountMl = Math.min(3000, Math.max(50, Math.round(Number(args.amountMl ?? 250))));
          const res = await this.hydration.logWater(userId, { amountMl });
          const daily = await this.hydration.getDailyWater(userId);
          return {
            name,
            ok: true,
            summary: `Logged +${amountMl} ml water (total today: ${daily.totalMl}/${daily.targetMl} ml)`,
            data: { entry: res, daily },
          };
        }
        case 'get_weight_history': {
          const data = await this.health.getWeightHistory(userId, 14);
          return {
            name,
            ok: true,
            summary: `7-day avg: ${data.rolling7DayAvgKg} kg (${data.logs.length} logs)`,
            data,
          };
        }
        case 'get_activity_summary': {
          const data = await this.health.getDailyActivity(userId);
          return {
            name,
            ok: true,
            summary: `Today: ${data.totals.steps} steps, ${data.totals.activeCalories} active kcal`,
            data,
          };
        }
        case 'create_task': {
          const title = String(args.title ?? '').trim();
          if (!title) return { name, ok: false, summary: 'Task title is required' };
          const task = await this.productivity.createTask(userId, {
            title,
            category: args.category ? String(args.category) : 'Personal',
            priority: args.priority ? Number(args.priority) : 2,
          });
          return {
            name,
            ok: true,
            summary: `Created task "${task.title}"`,
            data: task,
          };
        }
        case 'complete_task': {
          const query = String(args.taskIdOrQuery ?? '').toLowerCase();
          const tasks = await this.productivity.listTasks(userId);
          const target = tasks.find(
            (t) => t.id === query || t.title.toLowerCase().includes(query),
          );
          if (!target) {
            return { name, ok: false, summary: `No task matching "${query}"` };
          }
          const updated = await this.productivity.updateTask(userId, target.id, { completed: true });
          return { name, ok: true, summary: `Completed task "${updated.title}"`, data: updated };
        }
        case 'create_goal': {
          const title = String(args.title ?? 'New Goal');
          const targetValue = Number(args.targetValue ?? 100);
          const currentValue = Number(args.currentValue ?? targetValue);
          const startValue = Number(args.startValue ?? currentValue);
          const unit = String(args.unit ?? 'kg');
          const goal = await this.goals.createGoal(userId, {
            title,
            category: 'Personal',
            startValue,
            currentValue,
            targetValue,
            unit,
          });
          return { name, ok: true, summary: `Created goal "${goal.title}"`, data: goal };
        }
        case 'generate_weekly_report': {
          const [summary, weight, activity, habits] = await Promise.all([
            this.dashboard.getTodaySummary(userId),
            this.health.getWeightHistory(userId, 14),
            this.health.getDailyActivity(userId),
            this.productivity.listHabits(userId),
          ]);
          const avgSteps =
            activity.weeklySeries.length > 0
              ? Math.round(
                  activity.weeklySeries.reduce((s, d) => s + d.steps, 0) /
                    activity.weeklySeries.length,
                )
              : 0;
          return {
            name,
            ok: true,
            summary: `Weekly avg steps: ${avgSteps}/day, Weight 7d avg: ${weight.rolling7DayAvgKg} kg, Today completion: ${summary.completionScore}%`,
            data: { summary, weight, avgSteps, habits },
          };
        }
        default:
          return { name, ok: false, summary: `Unknown tool: ${name}` };
      }
    } catch (err) {
      return {
        name,
        ok: false,
        summary: err instanceof Error ? err.message : 'Tool execution failed',
      };
    }
  }
}

