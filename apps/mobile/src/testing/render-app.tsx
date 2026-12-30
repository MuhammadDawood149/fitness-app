// Starts the whole app (real layout and screens) at a given address, for tests.
import { renderRouter } from 'expo-router/testing-library';
import RootLayout from '@/app/_layout';
import Index from '@/app/index';
import AuthCallback from '@/app/auth-callback';
import BodyTest from '@/app/body-test';
import Welcome from '@/app/welcome';
import EmailScreen from '@/app/email';
import Verify from '@/app/verify';
import ForgotPassword from '@/app/forgot-password';
import ResetPassword from '@/app/reset-password';
import Home from '@/app/home';
import AddFood from '@/app/add-food';
import FoodDetail from '@/app/food';
import CustomFood from '@/app/custom-food';
import EditEntry from '@/app/entry';
import CopyMeal from '@/app/copy-meal';
import Gym from '@/app/gym';
import StartTraining from '@/app/start-training';
import ChoosePlan from '@/app/choose-plan';
import PlanPreview from '@/app/plan-preview';
import EditPlan from '@/app/edit-plan';
import EditDay from '@/app/edit-day';
import Exercises from '@/app/exercises';
import ExerciseDetail from '@/app/exercise';
import CustomExercise from '@/app/custom-exercise';
import EditWorkout from '@/app/edit-workout';
import PastWorkout from '@/app/past-workout';
import WorkoutHistory from '@/app/workout-history';
import WorkoutScreen from '@/app/workout';
import WorkoutSummary from '@/app/workout-summary';
import Progress from '@/app/progress';
import WeighIn from '@/app/weigh-in';
import CheckIn from '@/app/check-in';
import Measurements from '@/app/measurements';
import Measure from '@/app/measure';
import WeeklySummary from '@/app/weekly-summary';
import Suggestions from '@/app/suggestions';
import SuggestionSettings from '@/app/suggestion-settings';
import OnboardingLayout from '@/app/onboarding/_layout';
import AboutYou from '@/app/onboarding/about-you';
import UnderSixteen from '@/app/onboarding/under-16';
import Body from '@/app/onboarding/body';
import Activity from '@/app/onboarding/activity';
import GoalStep from '@/app/onboarding/goal';
import Training from '@/app/onboarding/training';
import TrainingDetails from '@/app/onboarding/training-details';
import Targets from '@/app/onboarding/targets';
import ProfileLayout from '@/app/profile/_layout';
import Profile from '@/app/profile/index';
import EditAbout from '@/app/profile/about';
import EditBody from '@/app/profile/body';
import EditActivity from '@/app/profile/activity';
import EditGoal from '@/app/profile/goal';
import EditTraining from '@/app/profile/training';
import EditTarget from '@/app/profile/target';
import Reminders from '@/app/profile/reminders';
import ExportData from '@/app/profile/export-data';
import Feedback from '@/app/profile/feedback';
import DeleteAccount from '@/app/profile/delete-account';

export function renderApp(initialUrl = '/') {
  return renderRouter(
    {
      _layout: RootLayout,
      index: Index,
      'auth-callback': AuthCallback,
      'body-test': BodyTest,
      welcome: Welcome,
      email: EmailScreen,
      verify: Verify,
      'forgot-password': ForgotPassword,
      'reset-password': ResetPassword,
      home: Home,
      'add-food': AddFood,
      food: FoodDetail,
      'custom-food': CustomFood,
      entry: EditEntry,
      'copy-meal': CopyMeal,
      gym: Gym,
      'start-training': StartTraining,
      'choose-plan': ChoosePlan,
      'plan-preview': PlanPreview,
      'edit-plan': EditPlan,
      'edit-day': EditDay,
      exercises: Exercises,
      exercise: ExerciseDetail,
      'custom-exercise': CustomExercise,
      workout: WorkoutScreen,
      'workout-summary': WorkoutSummary,
      'workout-history': WorkoutHistory,
      'past-workout': PastWorkout,
      'edit-workout': EditWorkout,
      progress: Progress,
      'weigh-in': WeighIn,
      'check-in': CheckIn,
      measurements: Measurements,
      measure: Measure,
      'weekly-summary': WeeklySummary,
      suggestions: Suggestions,
      'suggestion-settings': SuggestionSettings,
      'onboarding/_layout': OnboardingLayout,
      'onboarding/about-you': AboutYou,
      'onboarding/under-16': UnderSixteen,
      'onboarding/body': Body,
      'onboarding/activity': Activity,
      'onboarding/goal': GoalStep,
      'onboarding/training': Training,
      'onboarding/training-details': TrainingDetails,
      'onboarding/targets': Targets,
      'profile/_layout': ProfileLayout,
      'profile/index': Profile,
      'profile/about': EditAbout,
      'profile/body': EditBody,
      'profile/activity': EditActivity,
      'profile/goal': EditGoal,
      'profile/training': EditTraining,
      'profile/target': EditTarget,
      'profile/reminders': Reminders,
      'profile/export-data': ExportData,
      'profile/feedback': Feedback,
      'profile/delete-account': DeleteAccount,
    },
    { initialUrl },
  );
}
