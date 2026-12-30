jest.mock('shared/supabase/init')
jest.mock('shared/utils')
jest.mock('shared/supabase/utils')
jest.mock('common/util/try-catch')

import {createCompatibilityQuestion} from 'api/create-compatibility-question'
import {AuthedUser} from 'api/helpers/endpoint'
import {tryCatch} from 'common/util/try-catch'
import * as supabaseInit from 'shared/supabase/init'
import * as supabaseUtils from 'shared/supabase/utils'
import * as shareUtils from 'shared/utils'

describe('createCompatibilityQuestion', () => {
  const mockPg = {} as any
  beforeEach(() => {
    jest.resetAllMocks()
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('when the creator is banned from posting', () => {
    it('should refuse without inserting', async () => {
      ;(shareUtils.getUser as jest.Mock).mockResolvedValue({
        id: '123',
        isBannedFromPosting: true,
        banReason: 'under_review',
      })

      await expect(
        createCompatibilityQuestion(
          {question: 'mockQuestion', options: {}} as any,
          {uid: '123'} as AuthedUser,
          {} as any,
        ),
      ).rejects.toMatchObject({code: 403})

      expect(supabaseUtils.insert).not.toBeCalled()
    })
  })

  describe('when given valid input', () => {
    it('should successfully create compatibility questions', async () => {
      const mockQuestion = {} as any
      const mockOptions = {} as any
      const mockProps = {options: mockOptions, question: mockQuestion}
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any
      const mockCreator = {
        id: '123',
      }
      const mockData = {
        answer_type: 'mockAnswerType',
        category: 'mockCategory',
        created_time: 'mockCreatedTime',
        id: 1,
        importance_score: 1,
        multiple_choice_options: {first_choice: 'first_answer'},
        question: 'mockQuestion',
      }

      ;(shareUtils.getUser as jest.Mock).mockResolvedValue(mockCreator)
      ;(tryCatch as jest.Mock).mockResolvedValue({data: mockData, error: null})

      const results = await createCompatibilityQuestion(mockProps, mockAuth, mockReq)

      expect(results.question).toEqual(mockData)
      expect(shareUtils.getUser).toBeCalledTimes(1)
      expect(shareUtils.getUser).toBeCalledWith(mockAuth.uid)
      expect(supabaseUtils.insert).toBeCalledTimes(1)
      expect(supabaseUtils.insert).toBeCalledWith(expect.any(Object), 'compatibility_prompts', {
        creator_id: mockCreator.id,
        question: mockQuestion,
        answer_type: 'compatibility_multiple_choice',
        multiple_choice_options: mockOptions,
        importance_score: 0,
      })
    })
  })
  describe('when an error occurs', () => {
    it('throws if the account does not exist', async () => {
      const mockQuestion = {} as any
      const mockOptions = {} as any
      const mockProps = {options: mockOptions, question: mockQuestion}
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any

      ;(shareUtils.getUser as jest.Mock).mockResolvedValue(false)

      await expect(createCompatibilityQuestion(mockProps, mockAuth, mockReq)).rejects.toThrowError(
        'Your account was not found',
      )
    })

    it('throws if unable to create the question', async () => {
      const mockQuestion = {} as any
      const mockOptions = {} as any
      const mockProps = {options: mockOptions, question: mockQuestion}
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any
      const mockCreator = {
        id: '123',
      }

      ;(shareUtils.getUser as jest.Mock).mockResolvedValue(mockCreator)
      ;(tryCatch as jest.Mock).mockResolvedValue({data: null, error: Error})

      await expect(createCompatibilityQuestion(mockProps, mockAuth, mockReq)).rejects.toThrowError(
        'Error creating question',
      )
    })
  })
})
